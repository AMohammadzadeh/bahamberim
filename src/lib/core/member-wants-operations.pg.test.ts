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
    // activation drained every earlier session from its own cutoff, the read-only `after` included
    expect(await alive(after)).toBe(false);
    const reader = await client();
    expect((await reader.query("select level, source from wants")).rows).toEqual([{ level: "strong", source: "imported" }]);
    expect(await tool("status")).toMatchObject({ out: { active: true, converted: true, fenced: true } });

    const unfence = await tool("unfence", "--ack-240-cutover");
    expect(unfence).toMatchObject({ code: 0, out: { fenced: false, remaining: 0 } });
    expect(await alive(reader)).toBe(false); // read-only sessions were ended too
    const reopened = await client();
    expect(await sqlstate(reopened.query("insert into users (id, email, name) values ('x4', 'x4@example.com', 'x')"))).toBe("ok");
    expect(await sqlstate(pool.query("insert into users (id, email, name) values ('x5', 'x5@example.com', 'x')"))).toBe("ok");
    expect(poolErrors.length).toBeGreaterThan(0);
    expect((await reopened.query("select id from users where id like 'x%' order by id")).rows.map((r) => r.id)).toEqual(["x4", "x5"]);
  }, 120_000);

  // The tool's own steps, imported (the CLI only runs when executed directly).
  type Ops = {
    markCutoff(c: pg.Client): Promise<void>;
    drainSinceCutoff(c: pg.Client, o?: { attempts?: number; pauseMs?: number }): Promise<{ terminated: number; remaining: number }>;
    run(mode: string, c: pg.Client, o?: { attempts?: number; pauseMs?: number }): Promise<Record<string, unknown>>;
  };
  const ops = () => import(/* @vite-ignore */ new URL("../../../drizzle/operations/member-wants.mjs", import.meta.url).href) as Promise<Ops>;
  const alive = async (c: pg.Client) => (await sqlstate(c.query("select 1"))) === "ok";

  it("ends a pre-change writable session that began in the cutoff's own millisecond (review round 2)", async () => {
    const { markCutoff, drainSinceCutoff } = await ops();
    // A writer that connected before the role change, so it kept the writable default. Its start must carry a
    // sub-millisecond part, so a cutoff at that instant truncated to milliseconds would fall strictly before it.
    let writer: pg.Client;
    let started: string;
    for (;;) {
      writer = await client();
      const { rows: [r] } = await writer.query<{ t: string; us: number }>(
        "select backend_start::text as t, (extract(microseconds from backend_start)::int % 1000) as us from pg_stat_activity where pid = pg_backend_pid()");
      started = r.t;
      if (r.us !== 0) break;
      await writer.end();
    }
    const operator = await client();
    // the millisecond cutoff the previous version used really does fall before this writer's start
    const { rows: [{ before }] } = await operator.query<{ before: boolean }>(
      "select $1::timestamptz < $2::timestamptz as before", [new Date(started.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")), started]);
    expect(before).toBe(true);
    // the role change committed after the writer connected (what `fence` does before taking its cutoff)
    await operator.query(`begin read write; alter role ${role} in database ${database} set default_transaction_read_only = on; commit`);
    try {
      expect(await sqlstate(writer.query("insert into users (id, email, name) values ('w0', 'w0@example.com', 'w')"))).toBe("ok"); // still writable
      // the cutoff at exactly that writer's start: the drain must include it
      await markCutoff(operator);
      await operator.query("select set_config('bahamberim.drain_cutoff', $1, false)", [started]);
      const drained = await drainSinceCutoff(operator, { attempts: 20, pauseMs: 50 });
      expect(drained).toMatchObject({ remaining: 0 });
      expect(drained.terminated).toBeGreaterThanOrEqual(1);
      expect(await alive(writer)).toBe(false);
    } finally {
      await operator.query(`begin read write; alter role ${role} in database ${database} reset default_transaction_read_only; delete from users where id = 'w0'; commit`);
    }
  }, 60_000);

  it("activation and pause end any earlier writer themselves, and refuse without changing anything if one survives", async () => {
    const { run } = await ops();
    const operator = await client();
    expect(await run("fence", operator)).toMatchObject({ fenced: true, remaining: 0 });
    // a writer that escaped the fence's drain (whatever the cause): writable despite the role default
    const escaped = await client();
    await escaped.query("set default_transaction_read_only = off");
    expect(await sqlstate(escaped.query("insert into users (id, email, name) values ('e0', 'e0@example.com', 'e')"))).toBe("ok");

    // cannot end it (no drain passes): refused, nothing changed
    const before = (await operator.query("select active from want_lifecycle where id = 1")).rows[0];
    await expect(run("pause", operator, { attempts: 0 })).rejects.toMatchObject({ userMessage: expect.stringMatching(/still alive; nothing was changed/) });
    await expect(run("activate", operator, { attempts: 0 })).rejects.toMatchObject({ userMessage: expect.stringMatching(/still alive/) });
    expect((await operator.query("select active from want_lifecycle where id = 1")).rows[0]).toEqual(before);
    expect(await alive(escaped)).toBe(true);

    // normal path: its own fresh cutoff ends the escaped writer before it writes anything
    const paused = await run("pause", operator);
    expect(paused).toMatchObject({ active: false });
    expect(paused.drained).toBeGreaterThanOrEqual(1);
    expect(await alive(escaped)).toBe(false);
    expect(await run("unfence", operator)).toMatchObject({ fenced: false });
    await operator.query("begin read write; delete from users where id = 'e0'; commit");
  }, 60_000);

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
