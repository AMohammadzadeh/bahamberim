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
