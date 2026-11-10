// Member wants cutover (#240): the database write fence, activation and pause. docs/member-wants-cutover.md is the
// procedure. It ships in the runtime image under /app/drizzle/operations (the runtime artifact admits drizzle/) and
// runs inside the running app container (`liara app:shell`), with the container's own DATABASE_URL on the private
// network. It needs only `pg`, which the standalone server already contains. Never part of startup, health,
// migrations or the build; nothing runs without the explicit acknowledgement. Prints aggregates only.
//
//   node drizzle/operations/member-wants.cjs status
//   node drizzle/operations/member-wants.cjs fence|activate|pause|unfence --ack-240-cutover
//
// The fence: `default_transaction_read_only = on` for the app's own role in this database, then every other session
// of that role is terminated, so each connection afterwards starts read-only. That covers every writer that uses
// DATABASE_URL whatever its version: app instances (an old replica included), the cron endpoint, old open pages.
// Reads keep working, so the site stays up and this shell stays reachable. activate and pause write inside an
// explicit READ WRITE transaction and refuse to run unless the fence is up.

import pg from "pg";

const ACK = "--ack-240-cutover";
const NEEDS_ACK = new Set(["fence", "activate", "pause", "unfence"]);
const USAGE = "Usage: node drizzle/operations/member-wants.cjs status | fence|activate|pause|unfence --ack-240-cutover";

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
 * Ends every other session of this role that began before `since`, so each later connection takes the current
 * default. Sessions that began afterwards already have it. Retries until none is left or the time runs out.
 */
async function drainSince(client, since) {
  let terminated = 0;
  for (let attempt = 0; attempt < 50; attempt++) {
    const { rows } = await client.query(
      `select count(*) filter (where pg_terminate_backend(pid))::int as ended, count(*)::int as found
       from pg_stat_activity where usename = current_user and datname = current_database()
         and pid <> pg_backend_pid() and backend_start <= $1`, [since]);
    terminated += rows[0].ended;
    if (rows[0].found === 0) return { terminated, remaining: 0 };
    await sleep(200);
  }
  const { rows } = await client.query(
    `select count(*)::int as n from pg_stat_activity where usename = current_user and datname = current_database()
       and pid <> pg_backend_pid() and backend_start <= $1`, [since]);
  return { terminated, remaining: rows[0].n };
}

async function state(client) {
  // one client runs one query at a time
  const { rows: [gate] } = await client.query("select active, converted_at is not null as converted from want_lifecycle where id = 1");
  const { rows: [fence] } = await client.query(FENCED);
  const { rows: [others] } = await client.query(OTHERS);
  return { active: gate?.active ?? false, converted: gate?.converted ?? false, fenced: fence.fenced, otherSessions: others.n };
}

async function requireFence(client) {
  const { rows: [fence] } = await client.query(FENCED);
  if (!fence.fenced) throw Object.assign(new Error("not fenced"), { userMessage: "Refused: run fence first; activation and pause only run behind the write fence." });
}

async function run(mode, client) {
  switch (mode) {
    case "status":
      return state(client);
    case "fence": {
      await setFence(client, true);
      const { rows: [{ now }] } = await client.query("select clock_timestamp() as now");
      const drained = await drainSince(client, now);
      return { ...(await state(client)), ...drained };
    }
    case "unfence": {
      await setFence(client, false);
      const { rows: [{ now }] } = await client.query("select clock_timestamp() as now");
      const drained = await drainSince(client, now); // pooled read-only sessions must reconnect read-write
      return { ...(await state(client)), ...drained };
    }
    case "activate": {
      await requireFence(client);
      const { rows: [result] } = await readWrite(client, () => client.query("select * from activate_member_wants()"));
      return result;
    }
    case "pause": {
      await requireFence(client);
      const { rows: [result] } = await readWrite(client, () => client.query("update want_lifecycle set active = false where id = 1 returning active"));
      return result;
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

main().then((code) => { process.exitCode = code; });
