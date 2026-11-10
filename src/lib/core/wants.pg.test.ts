/** Real row-lock evidence: independent connections, throwaway database, never DATABASE_URL. */
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import * as schema from "../db/schema";
import type { Db } from "../db/types";
import { removeMember } from "./lists";
import { createOutboxMailer } from "./mailer";
import { addPlace } from "./places";
import { createList } from "./lists";
import { makeUser, pauseAt } from "./test-helpers";
import { getWantState, setWant, type WantRequest } from "./wants";
import { markVisited, reopenPlace } from "./visits";

const adminUrl = process.env.TEST_DATABASE_URL;
if (process.env.CI && !adminUrl) throw new Error("TEST_DATABASE_URL is required in CI");
if (adminUrl && adminUrl === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL");

describe.skipIf(!adminUrl)("member wants on PostgreSQL", () => {
  const database = `bb_wants_${randomBytes(6).toString("hex")}`;
  const clients: pg.Client[] = [];
  const gates: ReturnType<typeof pauseAt>[] = [];
  let url: string;
  let setup: Awaited<ReturnType<typeof connect>>;

  async function connect() {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    clients.push(client);
    const db: Db = drizzle(client, { schema });
    const { rows } = await client.query<{ pid: number }>("select pg_backend_pid() as pid");
    return { client, db, pid: rows[0].pid };
  }

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    try { await admin.query(`create database ${database}`); } finally { await admin.end(); }
    const parsed = new URL(adminUrl!);
    parsed.pathname = `/${database}`;
    url = parsed.toString();
    setup = await connect();
    await migrate(drizzle(setup.client, { schema }), { migrationsFolder: "drizzle" });
  }, 60_000);

  afterEach(async () => {
    for (const gate of gates.splice(0)) gate.release();
    await Promise.all(clients.splice(1).map((client) => client.end()));
    await setup.client.query("TRUNCATE users, lists, want_lifecycle CASCADE");
    await setup.db.insert(schema.wantLifecycle).values({ id: 1, active: false });
  });

  afterAll(async () => {
    await Promise.all(clients.map((client) => client.end()));
    if (!adminUrl || !url) return;
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    try { await admin.query(`drop database if exists ${database} with (force)`); } finally { await admin.end(); }
  });

  async function blocked(waiter: { pid: number }, holder: { pid: number }) {
    await expect.poll(async () => {
      const { rows } = await setup.client.query<{ blockers: number[] }>("select pg_blocking_pids($1) as blockers", [waiter.pid]);
      return rows[0].blockers.includes(holder.pid);
    }, { timeout: 10_000, interval: 20 }).toBe(true);
  }

  async function fixture(active = true) {
    const db = setup.db;
    const ali = await makeUser(db, "ali@example.com", "علی");
    const sara = await makeUser(db, "sara@example.com", "سارا");
    const listId = await createList(db, ali, { name: "test" });
    await db.insert(schema.memberships).values({ listId, userId: sara });
    const place = await addPlace(db, createOutboxMailer(db, { log: false }), ali, listId, { name: "test" });
    await db.update(schema.places).set({ priority: "high" }).where(eq(schema.places.id, place.id)); // pre-#240 data
    if (active) await db.execute(sql`select * from activate_member_wants()`);
    const request: WantRequest = { ...await getWantState(db, sara, place.id), streamId: crypto.randomUUID(), sequence: 1, level: "ordinary" };
    return { db, ali, sara, listId, place, request };
  }

  it("serializes duplicate and out-of-order states on the place row", async () => {
    const w = await fixture();
    const first = await connect();
    const second = await connect();
    const gate = pauseAt(first.db, (kind, table) => kind === "select" && table === schema.places);
    gates.push(gate);
    const newest = setWant(gate.db, w.sara, w.place.id, { ...w.request, sequence: 3, level: "strong" });
    await gate.allHeld;
    const older = setWant(second.db, w.sara, w.place.id, w.request);
    await blocked(second, first);
    gate.release();
    await Promise.all([newest, older]);
    await setWant(second.db, w.sara, w.place.id, { ...w.request, sequence: 3, level: "strong" });
    expect(await w.db.select().from(schema.wants).where(eq(schema.wants.userId, w.sara))).toMatchObject([{ level: "strong" }]);
  });

  it("removal waits for a member write then cascades it away", async () => {
    const w = await fixture();
    const writer = await connect();
    const remover = await connect();
    // The second membership SELECT is FOR KEY SHARE; pause after that lock has been acquired.
    let reads = 0;
    const gate = pauseAt(writer.db, (kind, table) => kind === "select" && table === schema.memberships && ++reads === 2);
    gates.push(gate);
    const write = setWant(gate.db, w.sara, w.place.id, w.request);
    await gate.allHeld;
    const removal = removeMember(remover.db, w.ali, w.listId, w.sara);
    await blocked(remover, writer);
    gate.release();
    await Promise.all([write, removal]);
    expect(await w.db.select().from(schema.wants).where(eq(schema.wants.userId, w.sara))).toEqual([]);
    expect(await w.db.select().from(schema.wantIntents).where(eq(schema.wantIntents.userId, w.sara))).toEqual([]);
  });

  it("a write waiting behind membership deletion cannot survive a leave/rejoin", async () => {
    const w = await fixture();
    const remover = await connect();
    const writer = await connect();
    await remover.client.query("BEGIN");
    await remover.db.delete(schema.memberships).where(eq(schema.memberships.userId, w.sara));
    const write = setWant(writer.db, w.sara, w.place.id, w.request);
    const rejected = expect(write).rejects.toMatchObject({ code: "not_found" });
    await blocked(writer, remover);
    await remover.client.query("COMMIT");
    await rejected;
    await w.db.insert(schema.memberships).values({ listId: w.listId, userId: w.sara });
    await expect(setWant(writer.db, w.sara, w.place.id, w.request)).rejects.toMatchObject({ code: "conflict" });
    expect(await w.db.select().from(schema.wants).where(eq(schema.wants.userId, w.sara))).toEqual([]);
  });

  it("completed activation rerun waits for organic changes and never resurrects a cleared choice", async () => {
    const w = await fixture();
    const writer = await connect();
    const converter = await connect();
    const request = { ...w.request, ...await getWantState(w.db, w.ali, w.place.id), level: "none" } satisfies WantRequest;
    const gate = pauseAt(writer.db, (kind, table) => kind === "select" && table === schema.places);
    gates.push(gate);
    const write = setWant(gate.db, w.ali, w.place.id, request);
    await gate.allHeld;
    const convert = converter.db.execute(sql`select * from activate_member_wants()`).then((result) => result);
    await blocked(converter, writer);
    gate.release();
    await Promise.all([write, convert]);
    expect(await w.db.select().from(schema.wants)).toEqual([]);
    expect((await w.db.select().from(schema.wantLifecycle))[0].convertedAt).not.toBeNull();
  });

  it("serializes competing streams with the same revision: exactly one commits", async () => {
    const w = await fixture();
    const first = await connect();
    const second = await connect();
    const gate = pauseAt(first.db, (kind, table) => kind === "select" && table === schema.places);
    gates.push(gate);
    const winner = setWant(gate.db, w.sara, w.place.id, { ...w.request, level: "strong" });
    await gate.allHeld;
    const loser = setWant(second.db, w.sara, w.place.id, { ...w.request, streamId: crypto.randomUUID(), level: "none" });
    const conflict = expect(loser).rejects.toMatchObject({ code: "conflict" });
    await blocked(second, first);
    gate.release();
    await winner;
    await conflict;
    expect(await w.db.select().from(schema.wants).where(eq(schema.wants.userId, w.sara))).toMatchObject([{ level: "strong" }]);
    expect(await w.db.select().from(schema.wantIntents).where(eq(schema.wantIntents.userId, w.sara))).toMatchObject([{ revision: 1, streamId: w.request.streamId }]);
  });

  it("a creator's organic clear waits for FIRST conversion and wins after it commits", async () => {
    const w = await fixture(false);
    const converter = await connect();
    const writer = await connect();
    const request = { ...w.request, ...await getWantState(w.db, w.ali, w.place.id), level: "none" } satisfies WantRequest;
    await converter.client.query("BEGIN");
    const result = await converter.client.query<{ imported: number; already_completed: boolean }>("select * from activate_member_wants()");
    expect(result.rows[0]).toMatchObject({ imported: 1, already_completed: false });
    const clear = setWant(writer.db, w.ali, w.place.id, request);
    await blocked(writer, converter);
    await converter.client.query("COMMIT");
    expect(await clear).toMatchObject({ changed: true, revision: 1 });
    await converter.db.execute(sql`select * from activate_member_wants()`);
    expect(await w.db.select().from(schema.wants)).toEqual([]);
    expect(await w.db.select().from(schema.wantIntents)).toMatchObject([{ userId: w.ali, level: "none" }]);
  });

  it("first conversion holds activation closed to requests until its transaction commits", async () => {
    const w = await fixture(false);
    const converter = await connect();
    const writer = await connect();
    await converter.client.query("BEGIN");
    await converter.db.execute(sql`select * from activate_member_wants()`);
    const write = setWant(writer.db, w.sara, w.place.id, { ...w.request, level: "strong" });
    await blocked(writer, converter);
    await converter.client.query("COMMIT");
    await write;
    expect(await w.db.select().from(schema.wants)).toHaveLength(2);
  });

  it("rejects an old-round want that was blocked behind go-again", async () => {
    const w = await fixture();
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
    const reopener = await connect();
    const writer = await connect();
    const gate = pauseAt(reopener.db, (kind, table) => kind === "select" && table === schema.places);
    gates.push(gate);
    const reopen = reopenPlace(gate.db, w.sara, w.place.id);
    await gate.allHeld;
    const write = setWant(writer.db, w.sara, w.place.id, { ...w.request, level: "strong" });
    const rejection = expect(write).rejects.toMatchObject({ code: "conflict" });
    await blocked(writer, reopener);
    gate.release();
    await reopen;
    await rejection;
    expect(await w.db.select().from(schema.wants)).toMatchObject([{ userId: w.sara, level: "ordinary" }]);
  });

  // #240 forms can no longer set priority, so an add racing the conversion is a plain add: it must still be imported.
  it("an automatic add started before cutover cannot suppress its import", async () => {
    const w = await fixture(false);
    const adder = await connect();
    const converter = await connect();
    const gate = pauseAt(adder.db, (kind, table) => kind === "select" && table === schema.wantLifecycle);
    gates.push(gate);
    const addition = addPlace(gate.db, createOutboxMailer(adder.db, { log: false }), w.ali, w.listId, { name: "overlap" });
    await gate.allHeld;
    const conversion = converter.db.execute(sql`select * from activate_member_wants()`).then((result) => result);
    await blocked(converter, adder);
    gate.release();
    const [place] = await Promise.all([addition, conversion]);
    expect(await w.db.select().from(schema.wants).where(eq(schema.wants.placeId, place.id))).toMatchObject([{ level: "ordinary", source: "imported" }]);
  });
});
