/**
 * The member-wants operator tool against real PostgreSQL, as a non-superuser role that owns its database (the shape
 * of a managed app role). Throwaway database and role from TEST_DATABASE_URL, never DATABASE_URL.
 */
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "../db/schema";

const adminUrl = process.env.TEST_DATABASE_URL;
if (process.env.CI && !adminUrl) throw new Error("TEST_DATABASE_URL is required in CI");
if (adminUrl && adminUrl === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL");

const execFileAsync = promisify(execFile); // no shell: an argument array

describe.skipIf(!adminUrl)("member-wants operator tool on PostgreSQL", () => {
  const suffix = randomBytes(6).toString("hex");
  const database = `bb_ops_${suffix}`;
  const role = `bb_app_${suffix}`;
  const password = randomBytes(12).toString("hex");
  let appUrl: string;
  const open: { end(): Promise<void> }[] = [];

  async function admin<T>(fn: (c: pg.Client) => Promise<T>) {
    const c = new pg.Client({ connectionString: adminUrl });
    await c.connect();
    try { return await fn(c); } finally { await c.end(); }
  }
  async function client() {
    const c = new pg.Client({ connectionString: appUrl });
    c.on("error", () => {}); // terminated by the fence on purpose
    await c.connect();
    open.push(c);
    return c;
  }
  async function tool(...args: string[]) {
    try {
      const { stdout } = await execFileAsync(process.execPath, ["drizzle/operations/member-wants.mjs", ...args], {
        env: { ...process.env, DATABASE_URL: appUrl }, timeout: 60_000,
      });
      return { code: 0, out: JSON.parse(stdout.trim()), err: "" };
    } catch (error) {
      const e = error as { code: number; stdout: string; stderr: string };
      return { code: e.code, out: null, err: e.stderr };
    }
  }
  const sqlstate = (promise: Promise<unknown>) => promise.then(() => "ok", (e: { code?: string }) => e.code ?? "ended");

  beforeAll(async () => {
    await admin(async (c) => {
      await c.query(`create role ${role} login nosuperuser nocreatedb nocreaterole password '${password}'`);
      await c.query(`create database ${database} owner ${role}`);
    });
    const u = new URL(adminUrl!);
    u.username = role;
    u.password = password;
    u.pathname = `/${database}`;
    appUrl = u.toString();
    const setup = await client();
    await migrate(drizzle(setup, { schema }), { migrationsFolder: "drizzle" });
    // one list, two members, one place by the creator, with a legacy high priority
    await setup.query(`insert into users (id, email, name) values ('u1', 'a@example.com', 'a'), ('u2', 'b@example.com', 'b')`);
    await setup.query(`insert into lists (id, name, creator_id, permissions) values ('l1', 'l', 'u1', '{"add":"all","edit":"all","visit":"all","delete":"creator","invite":"creator"}')`);
    await setup.query(`insert into memberships (list_id, user_id, role) values ('l1', 'u1', 'creator'), ('l1', 'u2', 'member')`);
    await setup.query(`insert into places (id, list_id, name, priority, created_by) values ('p1', 'l1', 'p', 'high', 'u1')`);
  }, 120_000);

  afterAll(async () => {
    await Promise.all(open.map((c) => c.end().catch(() => {})));
    if (!adminUrl) return;
    await admin(async (c) => {
      await c.query(`drop database if exists ${database} with (force)`);
      await c.query(`drop role if exists ${role}`);
    });
  });

  it("fences every session of the app role, activates only behind the fence, and unfences", async () => {
    expect(await tool("status")).toMatchObject({ code: 0, out: { active: false, converted: false, fenced: false } });

    // refused without the fence; nothing changes
    const early = await tool("activate", "--ack-240-cutover");
    expect(early).toMatchObject({ code: 1 });
    expect(early.err).toMatch(/run fence first/);

    // a session opened before the fence (an old replica, the cron, an app pool) and a pool that must survive
    const before = await client();
    const pool = new pg.Pool({ connectionString: appUrl, max: 2 });
    const poolErrors: unknown[] = [];
    pool.on("error", (e) => poolErrors.push(e));
    open.push(pool);
    await pool.query("select 1");

    const fence = await tool("fence", "--ack-240-cutover");
    expect(fence).toMatchObject({ code: 0, out: { fenced: true, remaining: 0 } });
    expect(fence.out.terminated).toBeGreaterThanOrEqual(2);

    expect(await sqlstate(before.query("insert into users (id, email, name) values ('x1', 'x1@example.com', 'x')"))).not.toBe("ok");
    const after = await client(); // any writer connecting during the fence
    expect(await sqlstate(after.query("select count(*) from places"))).toBe("ok");
    expect(await sqlstate(after.query("insert into users (id, email, name) values ('x2', 'x2@example.com', 'x')"))).toBe("25006");
    expect(await sqlstate(after.query("update want_lifecycle set active = true where id = 1"))).toBe("25006");
    // the pool lost its idle connection, reported it on 'error', and reconnects read-only
    expect(await sqlstate(pool.query("insert into users (id, email, name) values ('x3', 'x3@example.com', 'x')"))).toBe("25006");
    expect(await sqlstate(pool.query("select 1"))).toBe("ok");

    const activated = await tool("activate", "--ack-240-cutover");
    expect(activated).toMatchObject({ code: 0, out: { imported: 1, already_completed: false } });
    const again = await tool("activate", "--ack-240-cutover");
    expect(again).toMatchObject({ code: 0, out: { imported: 0, already_completed: true } });
    expect((await after.query("select level, source from wants")).rows).toEqual([{ level: "strong", source: "imported" }]);
    expect(await tool("status")).toMatchObject({ out: { active: true, converted: true, fenced: true } });

    const unfence = await tool("unfence", "--ack-240-cutover");
    expect(unfence).toMatchObject({ code: 0, out: { fenced: false, remaining: 0 } });
    expect(await sqlstate(after.query("select 1"))).not.toBe("ok"); // read-only sessions were ended too
    const reopened = await client();
    expect(await sqlstate(reopened.query("insert into users (id, email, name) values ('x4', 'x4@example.com', 'x')"))).toBe("ok");
    expect(await sqlstate(pool.query("insert into users (id, email, name) values ('x5', 'x5@example.com', 'x')"))).toBe("ok");
    expect(poolErrors.length).toBeGreaterThan(0);
    expect((await reopened.query("select id from users where id like 'x%' order by id")).rows.map((r) => r.id)).toEqual(["x4", "x5"]);
  }, 120_000);

  it("pauses behind the fence and keeps completion", async () => {
    expect((await tool("pause", "--ack-240-cutover")).err).toMatch(/run fence first/);
    expect(await tool("fence", "--ack-240-cutover")).toMatchObject({ code: 0 });
    expect(await tool("pause", "--ack-240-cutover")).toMatchObject({ code: 0, out: { active: false } });
    expect(await tool("unfence", "--ack-240-cutover")).toMatchObject({ code: 0 });
    expect(await tool("status")).toMatchObject({ out: { active: false, converted: true, fenced: false } });
    // reactivation behind the fence imports nothing again
    await tool("fence", "--ack-240-cutover");
    expect(await tool("activate", "--ack-240-cutover")).toMatchObject({ out: { imported: 0, already_completed: true } });
    expect(await tool("unfence", "--ack-240-cutover")).toMatchObject({ out: { fenced: false } });
  }, 120_000);
});
