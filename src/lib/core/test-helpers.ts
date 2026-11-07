import { users } from "../db/schema";
import { createTestDb } from "../db/test-db";
import type { Db } from "../db/types";
import { createList } from "./lists";
import { type Mailer, createOutboxMailer } from "./mailer";

export interface TestWorld {
  db: Db;
  mailer: Mailer;
  /** the list creator */
  ali: string;
  /** a second member (not yet in any list) */
  sara: string;
  /** someone who belongs to no list */
  eve: string;
}

export async function makeUser(db: Db, email: string, name: string): Promise<string> {
  const [row] = await db.insert(users).values({ email, name }).returning({ id: users.id });
  return row.id;
}

export async function newWorld(): Promise<TestWorld> {
  const db = await createTestDb();
  return {
    db,
    mailer: createOutboxMailer(db, { log: false }),
    ali: await makeUser(db, "ali@example.com", "علی"),
    sara: await makeUser(db, "sara@example.com", "سارا"),
    eve: await makeUser(db, "eve@example.com", "ایو"),
  };
}

/** A list created by Ali. */
export async function worldWithList(): Promise<TestWorld & { listId: string }> {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "با سارا" });
  return { ...w, listId };
}

/**
 * Makes request interleavings deterministic. Returns a Db whose first `count` SELECTs from
 * `table` are held after they have read their rows, until `release()`. `allHeld` resolves once
 * all `count` have read, so a test can make several requests read the same row before any of
 * them writes, or pause one request while another runs to the end. Everything else, including
 * transactions, goes straight to the real database.
 */
export function holdSelects(db: Db, table: object, count: number) {
  let held = 0;
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let reached!: () => void;
  const allHeld = new Promise<void>((resolve) => (reached = resolve));

  const wrap = (builder: object, from?: unknown): object =>
    new Proxy(builder, {
      get(target, prop) {
        if (prop === "then") {
          const run = (target as PromiseLike<unknown>).then.bind(target);
          return (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
            run(async (rows) => {
              if (from === table && held < count) {
                held += 1;
                if (held === count) reached();
                await released;
              }
              return rows;
            }).then(onFulfilled, onRejected);
        }
        const value = Reflect.get(target, prop, target);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          const out = value.apply(target, args);
          return out && typeof out === "object" ? wrap(out, prop === "from" ? args[0] : from) : out;
        };
      },
    });

  const proxied = new Proxy(db, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (typeof value !== "function") return value;
      if (prop === "select") return (...args: unknown[]) => wrap(value.apply(target, args));
      return value.bind(target);
    },
  }) as Db;
  return { db: proxied, allHeld, release };
}
