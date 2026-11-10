// Member wants cutover (#240): the database write fence, activation and pause. docs/member-wants-cutover.md is the
// procedure. It ships in the runtime image under /app/drizzle/operations (the runtime artifact admits drizzle/) and
// runs inside the running app container (`liara app:shell`), with the container's own DATABASE_URL on the private
// network. It needs only `pg`, which the standalone server already contains. Never part of startup, health,
// migrations or the build; nothing runs without the explicit acknowledgement. Prints aggregates only.
//
//   node drizzle/operations/member-wants.mjs status
//   node drizzle/operations/member-wants.mjs fence|activate|pause|unfence --ack-240-cutover
//
// The fence: `default_transaction_read_only = on` for the app's own role in this database, then every other session
// of that role is terminated, so each connection afterwards starts read-only. That covers every writer that uses
// DATABASE_URL whatever its version: app instances (an old replica included), the cron endpoint, old open pages.
// Reads keep working, so the site stays up and this shell stays reachable. activate and pause write inside an
// explicit READ WRITE transaction and refuse unless the fence is up and, by their own fresh cutoff, no earlier
// session of the role is left. Cutoffs stay on the server at microsecond precision (markCutoff).

import { pathToFileURL } from "node:url";
import pg from "pg";

const ACK = "--ack-240-cutover";
const NEEDS_ACK = new Set(["fence", "activate", "pause", "unfence"]);
const USAGE = "Usage: node drizzle/operations/member-wants.mjs status | fence|activate|pause|unfence --ack-240-cutover";
/** Session setting holding the drain cutoff. It never leaves the server: see markCutoff. */
const CUTOFF = "bahamberim.drain_cutoff";

const FENCED = `select exists (
  select 1 from pg_db_role_setting s
  join pg_roles r on r.oid = s.setrole join pg_database d on d.oid = s.setdatabase
  where r.rolname = current_user and d.datname = current_database()
    and 'default_transaction_read_only=on' = any(s.setconfig)) as fenced`;
const OTHERS = `select count(*)::int as n from pg_stat_activity
  where usename = current_user and datname = current_database() and pid <> pg_backend_pid()`;

const out = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readWrite(client, fn) {
  await client.query("begin read write");
  try {
    const result = await fn();
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  }
}

async function setFence(client, on) {
  await readWrite(client, () => client.query(`do $$ begin execute format(
    ${on ? "'alter role %I in database %I set default_transaction_read_only = on'" : "'alter role %I in database %I reset default_transaction_read_only'"},
    current_user, current_database()); end $$`));
}

/**
 * Records "now" as this session's drain cutoff, at full microsecond precision, on the server. It must never be
 * read into JavaScript: node-postgres parses timestamptz into a Date, which keeps only milliseconds, so a session
 * that began earlier in the same millisecond would compare as later and escape the drain while still holding the
 * old writable default (#245 review). Called after the role change has committed, so every session that began
 * after the cutoff read the new default when it connected.
 */
export async function markCutoff(client) {
  await client.query(`select set_config('${CUTOFF}', clock_timestamp()::text, false)`);
}

const BEFORE_CUTOFF = `usename = current_user and datname = current_database() and pid <> pg_backend_pid()
  and backend_start <= current_setting('${CUTOFF}')::timestamptz`;

/**
 * Ends every other session of this role that began at or before this session's cutoff (markCutoff), so each later
 * connection takes the current default. Sessions that began afterwards already have it. Retries until none is
 * left or the time runs out; `remaining` is what is still alive, compared on the server.
 */
export async function drainSinceCutoff(client, { attempts = 50, pauseMs = 200 } = {}) {
  let terminated = 0;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const { rows } = await client.query(
      `select count(*) filter (where pg_terminate_backend(pid))::int as ended, count(*)::int as found
       from pg_stat_activity where ${BEFORE_CUTOFF}`);
    terminated += rows[0].ended;
    if (rows[0].found === 0) break;
    await sleep(pauseMs);
  }
  const { rows } = await client.query(`select count(*)::int as n from pg_stat_activity where ${BEFORE_CUTOFF}`);
  return { terminated, remaining: rows[0].n };
}

/** A fresh cutoff taken now, then a drain: what fence, unfence and every writing step use. */
export async function drainNow(client, options) {
  await markCutoff(client);
  return drainSinceCutoff(client, options);
}

async function state(client) {
  // one client runs one query at a time
  const { rows: [gate] } = await client.query("select active, converted_at is not null as converted from want_lifecycle where id = 1");
  const { rows: [fence] } = await client.query(FENCED);
  const { rows: [others] } = await client.query(OTHERS);
  return { active: gate?.active ?? false, converted: gate?.converted ?? false, fenced: fence.fenced, otherSessions: others.n };
}

const refuse = (userMessage) => Object.assign(new Error("refused"), { userMessage });

/**
 * The precondition of every writing step, checked by that step itself rather than trusted from an earlier `fence`:
 * the fence is set, and no other session of the role that began before a cutoff taken now (with the fence already
 * committed) is still alive. Sessions that began later read the read-only default when they connected.
 */
export async function requireDrainedFence(client, options) {
  const { rows: [fence] } = await client.query(FENCED);
  if (!fence.fenced) throw refuse("Refused: run fence first; activation and pause only run behind the write fence.");
  const drained = await drainNow(client, options);
  if (drained.remaining !== 0) throw refuse(`Refused: ${drained.remaining} earlier session(s) of the app role are still alive; nothing was changed. Run status, then retry.`);
  return drained;
}

export async function run(mode, client, options) {
  switch (mode) {
    case "status":
      return state(client);
    case "fence": {
      await setFence(client, true);
      return { ...(await drainNow(client, options)), ...(await state(client)) };
    }
    case "unfence": {
      await setFence(client, false);
      // pooled read-only sessions must reconnect read-write
      return { ...(await drainNow(client, options)), ...(await state(client)) };
    }
    case "activate": {
      const drained = await requireDrainedFence(client, options);
      const { rows: [result] } = await readWrite(client, () => client.query("select * from activate_member_wants()"));
      return { ...result, drained: drained.terminated };
    }
    case "pause": {
      const drained = await requireDrainedFence(client, options);
      const { rows: [result] } = await readWrite(client, () => client.query("update want_lifecycle set active = false where id = 1 returning active"));
      return { ...result, drained: drained.terminated };
    }
  }
}

async function main() {
  const [mode, ack, ...rest] = process.argv.slice(2);
  const valid = mode === "status" ? ack === undefined : NEEDS_ACK.has(mode) && ack === ACK && rest.length === 0;
  if (!valid) {
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }
  if (!process.env.DATABASE_URL) {
    process.stderr.write("DATABASE_URL is missing: run this inside the app container, where it is already set.\n");
    return 1;
  }
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    application_name: "member-wants-cutover",
    lock_timeout: 10_000,
    statement_timeout: 60_000,
  });
  try {
    await client.connect();
    out(await run(mode, client));
    return 0;
  } catch (error) {
    // SQL errors can carry connection details or user data: report only our own message or the SQLSTATE.
    const code = typeof error?.code === "string" && /^[0-9A-Z]{5}$/.test(error.code) ? ` (SQLSTATE ${error.code})` : "";
    process.stderr.write(`${error?.userMessage ?? `${mode} did not complete${code}. Run status; a lost connection can hide a committed result.`}\n`);
    return 1;
  } finally {
    await client.end().catch(() => {});
  }
}

// Run as the operator command; when imported (the PostgreSQL regression test), only export the steps.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => { process.exitCode = code; });
}
