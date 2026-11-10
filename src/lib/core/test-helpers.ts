import { eq } from "drizzle-orm";
import { type Priority, places, users } from "../db/schema";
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

export type StatementKind = "select" | "insert" | "update" | "delete";

/**
 * Makes request interleavings deterministic. Returns a Db that runs every statement normally but
 * holds the first `count` statements that `match` picks, after they have run, until `release()`.
 * `allHeld` resolves once all `count` have run. Statements inside `db.transaction` are matched too
 * (`inTransaction` is true there), so a test can stop a request while its transaction holds row
 * locks, or make several requests read the same row before any of them writes. On PostgreSQL with
 * one connection per request this shows real lock waits; on PGlite (one connection) it only orders
 * statements.
 */
export function pauseAt(
  db: Db,
  match: (kind: StatementKind, table: unknown, inTransaction: boolean) => boolean,
  count = 1,
) {
  let held = 0;
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let reached!: () => void;
  const allHeld = new Promise<void>((resolve) => (reached = resolve));

  const wrapStatement = (builder: object, kind: StatementKind, table: unknown, inTx: boolean): object =>
    new Proxy(builder, {
      get(target, prop) {
        if (prop === "then") {
          const run = (target as PromiseLike<unknown>).then.bind(target);
          return (onFulfilled?: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
            run(async (rows) => {
              if (held < count && match(kind, table, inTx)) {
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
          const next = prop === "from" ? args[0] : table;
          return out && typeof out === "object" ? wrapStatement(out, kind, next, inTx) : out;
        };
      },
    });

  const wrapDb = (inner: Db, inTx: boolean): Db =>
    new Proxy(inner, {
      get(target, prop) {
        const value = Reflect.get(target, prop, target);
        if (typeof value !== "function") return value;
        if (prop === "select") return (...args: unknown[]) => wrapStatement(value.apply(target, args), "select", undefined, inTx);
        if (prop === "insert" || prop === "update" || prop === "delete") {
          return (table: unknown) => wrapStatement(value.call(target, table), prop, table, inTx);
        }
        if (prop === "transaction") {
          return (fn: (tx: Db) => Promise<unknown>, config?: unknown) =>
            value.call(target, (tx: Db) => fn(wrapDb(tx, true)), config);
        }
        return value.bind(target);
      },
    }) as Db;

  return { db: wrapDb(db, false), allHeld, release };
}

/** pauseAt for the first `count` SELECTs from `table`, inside or outside a transaction. */
export function holdSelects(db: Db, table: object, count: number) {
  return pauseAt(db, (kind, from) => kind === "select" && from === table, count);
}

/**
 * Pre-#240 data: a place's legacy priority, which the app can no longer write (#240 removed it from every form) but
 * which existing rows still carry until #241 drops the column, and which #239's conversion reads.
 */
export async function withLegacyPriority<T extends { id: string }>(db: Db, place: T, priority: Priority): Promise<T> {
  await db.update(places).set({ priority }).where(eq(places.id, place.id));
  return place;
}