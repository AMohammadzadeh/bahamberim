/**
 * Password reset, password sign-in and sign-in codes on a real PostgreSQL server, with one
 * connection per request, so row locks really make one request wait for another. PGlite (used by
 * the other tests) has a single connection and cannot show that.
 *
 * Runs only with TEST_DATABASE_URL, a throwaway server this test may create databases on (CI's
 * `postgres` service). It never reads DATABASE_URL. Each run makes its own database and drops it.
 * In CI a missing TEST_DATABASE_URL is an error, not a skip.
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { type NodePgDatabase, drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "../config";
import * as schema from "../db/schema";
import { loginCodes, sessions, users } from "../db/schema";
import type { Db } from "../db/types";
import { getSessionUser, requestLoginCode, verifyLoginCode } from "./auth";
import { loginWithPassword, registerWithPassword, requestPasswordReset, requestSignupCode, resetPasswordWithEmailCode } from "./credentials";
import { createOutboxMailer } from "./mailer";
import { pauseAt } from "./test-helpers";

const adminUrl = process.env.TEST_DATABASE_URL;
if (process.env.CI && !adminUrl) throw new Error("TEST_DATABASE_URL must be set in CI: these tests need a real PostgreSQL server");
if (adminUrl && adminUrl === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must not be the app's DATABASE_URL");

const CODE = "12345";
const here = { address: "10.0.0.1" };
const sara = { username: "sara_m", name: "سارا", password: "a fine long passphrase", email: "sara@example.com" };
const newPassword = "another long passphrase";

interface Conn {
  db: Db;
  raw: NodePgDatabase<typeof schema>;
  client: pg.Client;
  pid: number;
}

describe.skipIf(!adminUrl)("on PostgreSQL with one connection per request", () => {
  const dbName = `bb_locks_${randomBytes(6).toString("hex")}`;
  let url: string;
  let setup: Conn;
  const open: pg.Client[] = [];
  // gates of the running test: a failing test must not leave a request paused inside a transaction
  const gates: { release: () => void }[] = [];
  const gated = (g: ReturnType<typeof pauseAt>) => (gates.push(g), g);

  async function connect(): Promise<Conn> {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    open.push(client);
    const { rows } = await client.query<{ pid: number }>("select pg_backend_pid() as pid");
    const raw = drizzle(client, { schema });
    return { client, pid: rows[0].pid, raw, db: raw as unknown as Db };
  }

  /** Waits until `waiter` is blocked on a lock held by `holder`; fails if that never happens. */
  async function blockedBy(waiter: Conn, holder: Conn, ms = 10_000) {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const { rows } = await setup.client.query<{ blockers: number[] }>("select pg_blocking_pids($1) as blockers", [waiter.pid]);
      if (rows[0].blockers.includes(holder.pid)) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`connection ${waiter.pid} was never blocked by ${holder.pid}`);
  }

  const settled = <T>(p: Promise<T>) => {
    const state = { done: false };
    p.then(
      () => (state.done = true),
      () => (state.done = true),
    );
    return state;
  };

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query(`create database ${dbName}`);
    await admin.end();
    const u = new URL(adminUrl!);
    u.pathname = `/${dbName}`;
    url = u.toString();
    setup = await connect();
    await migrate(setup.raw, { migrationsFolder: "drizzle" });
  }, 60_000);

  afterAll(async () => {
    await Promise.all(open.map((c) => c.end().catch(() => {})));
    if (!adminUrl || !url) return;
    const admin = new pg.Client({ connectionString: adminUrl });
    await admin.connect();
    await admin.query(`drop database if exists ${dbName} with (force)`);
    await admin.end();
  }, 60_000);

  afterEach(async () => {
    for (const g of gates.splice(0)) g.release();
    // closing the per-request connections ends any transaction a failed test left open
    await Promise.all(open.splice(1).map((c) => c.end().catch(() => {})));
  });

  beforeEach(async () => {
    const { rows } = await setup.client.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    await setup.client.query(`truncate ${rows.map((r) => `"${r.tablename}"`).join(", ")} cascade`);
  });

  async function signUpSara(): Promise<string> {
    const mailer = createOutboxMailer(setup.db, { log: false });
    await requestSignupCode(setup.db, mailer, sara, { address: "10.0.5.1" });
    return (await registerWithPassword(setup.db, { ...sara, code: CODE }, here)).id;
  }

  const requestReset = () => requestPasswordReset(setup.db, createOutboxMailer(setup.db, { log: false }), sara.email, { address: "10.0.5.2" });
  const sessionsOf = (id: string) => setup.db.select().from(sessions).where(eq(sessions.userId, id));

  it("login holds the lock: the reset waits for it, then ends the session the login made", async () => {
    const id = await signUpSara();
    await requestReset();
    const loginConn = await connect();
    const resetConn = await connect();

    // the login stops inside its transaction, right after SELECT … FOR UPDATE on the user row
    const gate = gated(pauseAt(loginConn.db, (kind, table, inTx) => kind === "select" && table === users && inTx));
    const login = loginWithPassword(gate.db, { username: sara.username, password: sara.password }, here);
    await gate.allHeld;

    const reset = resetPasswordWithEmailCode(resetConn.db, { email: sara.email, code: CODE, password: newPassword });
    const resetState = settled(reset);
    await blockedBy(resetConn, loginConn);
    expect(resetState.done).toBe(false);

    gate.release();
    const signedIn = await login;
    const done = await reset;

    expect(await getSessionUser(setup.db, signedIn.token)).toBeNull();
    const left = await sessionsOf(id);
    expect(left).toHaveLength(1);
    expect(await getSessionUser(setup.db, done.token)).toMatchObject({ id });
  }, 60_000);

  it("reset holds the lock: an old-password login waits for it, then fails", async () => {
    const id = await signUpSara();
    await requestReset();
    const loginConn = await connect();
    const resetConn = await connect();

    // the reset stops inside its transaction after changing the password and deleting sessions
    const gate = gated(pauseAt(resetConn.db, (kind, table, inTx) => kind === "delete" && table === sessions && inTx));
    const reset = resetPasswordWithEmailCode(gate.db, { email: sara.email, code: CODE, password: newPassword });
    await gate.allHeld;

    const login = loginWithPassword(loginConn.db, { username: sara.username, password: sara.password }, here);
    const outcome = login.then(
      () => "signed in",
      (e: { code?: string }) => e.code,
    );
    const loginState = settled(login);
    await blockedBy(loginConn, resetConn);
    expect(loginState.done).toBe(false);

    gate.release();
    const done = await reset;
    expect(await outcome).toBe("wrong_credentials");

    const left = await sessionsOf(id);
    expect(left).toHaveLength(1);
    expect(await getSessionUser(setup.db, done.token)).toMatchObject({ id });
  }, 60_000);

  it("two resets with the same code on two connections: exactly one goes through", async () => {
    const id = await signUpSara();
    await requestReset();
    const a = await connect();
    const b = await connect();
    // both read the unused code before either reserves an attempt or claims it
    const gateA = gated(pauseAt(a.db, (kind, table) => kind === "select" && table === loginCodes));
    const gateB = gated(pauseAt(b.db, (kind, table) => kind === "select" && table === loginCodes));
    const results = Promise.allSettled([
      resetPasswordWithEmailCode(gateA.db, { email: sara.email, code: CODE, password: newPassword }),
      resetPasswordWithEmailCode(gateB.db, { email: sara.email, code: CODE, password: "a different passphrase" }),
    ]);
    await Promise.all([gateA.allHeld, gateB.allHeld]);
    gateA.release();
    gateB.release();
    const [ra, rb] = await results;

    expect([ra.status, rb.status].sort()).toEqual(["fulfilled", "rejected"]);
    const lost = (ra.status === "rejected" ? ra : rb) as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ code: "expired" });
    const winner = ra.status === "fulfilled" ? newPassword : "a different passphrase";
    expect((await loginWithPassword(setup.db, { username: sara.username, password: winner }, here)).id).toBe(id);
  }, 60_000);

  it("two email sign-ins with the same code on two connections: exactly one goes through", async () => {
    const mailer = createOutboxMailer(setup.db, { log: false });
    await requestLoginCode(setup.db, mailer, "ali@example.com", here);
    await verifyLoginCode(setup.db, "ali@example.com", CODE); // an existing account
    await requestLoginCode(setup.db, mailer, "ali@example.com", here);
    const a = await connect();
    const b = await connect();
    const gateA = gated(pauseAt(a.db, (kind, table) => kind === "select" && table === loginCodes));
    const gateB = gated(pauseAt(b.db, (kind, table) => kind === "select" && table === loginCodes));
    const results = Promise.allSettled([verifyLoginCode(gateA.db, "ali@example.com", CODE), verifyLoginCode(gateB.db, "ali@example.com", CODE)]);
    await Promise.all([gateA.allHeld, gateB.allHeld]);
    gateA.release();
    gateB.release();
    expect((await results).filter((r) => r.status === "fulfilled")).toHaveLength(1);
  }, 60_000);

  it("parallel wrong guesses on separate connections: no more than the limit are checked", async () => {
    await requestLoginCode(setup.db, createOutboxMailer(setup.db, { log: false }), "ali@example.com", here);
    const tries = config.maxCodeAttempts + 3;
    const conns = await Promise.all(Array.from({ length: tries }, () => connect()));
    const guessGates = conns.map((c) => gated(pauseAt(c.db, (kind, table) => kind === "select" && table === loginCodes)));
    const results = Promise.allSettled(guessGates.map((g, i) => verifyLoginCode(g.db, "ali@example.com", String(10000 + i))));
    await Promise.all(guessGates.map((g) => g.allHeld));
    for (const g of guessGates) g.release();

    const codes = (await results).map((r) => (r.status === "rejected" ? (r.reason as { code: string }).code : "ok"));
    expect(codes.filter((c) => c === "wrong_code")).toHaveLength(config.maxCodeAttempts);
    expect(codes.filter((c) => c === "rate_limited")).toHaveLength(3);
    const [row] = await setup.db.select().from(loginCodes);
    expect(row.attempts).toBe(config.maxCodeAttempts);
  }, 60_000);
});
