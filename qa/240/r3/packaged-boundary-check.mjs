// Run INSIDE the app container against the shipped tool (/app/drizzle/operations/member-wants.mjs): a writer that
// connected before the role change, whose start shares the cutoff's millisecond, must be ended by the drain.
import pg from "pg";
const { markCutoff, drainSinceCutoff } = await import("/app/drizzle/operations/member-wants.mjs");

const url = process.env.DATABASE_URL;
const open = async () => { const c = new pg.Client({ connectionString: url }); c.on("error", () => {}); await c.connect(); return c; };
let writer, started, us;
for (;;) {
  writer = await open();
  const { rows: [r] } = await writer.query("select backend_start::text as t, (extract(microseconds from backend_start)::int % 1000) as us from pg_stat_activity where pid = pg_backend_pid()");
  ({ t: started, us } = r);
  if (us !== 0) break;
  await writer.end();
}
const operator = await open();
const { rows: [{ msCutoffBefore }] } = await operator.query(
  "select $1::timestamptz < $2::timestamptz as \"msCutoffBefore\"", [new Date(started.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")), started]);
await operator.query("begin read write; do $$ begin execute format('alter role %I in database %I set default_transaction_read_only = on', current_user, current_database()); end $$; commit");
const writableBefore = await writer.query("select current_setting('transaction_read_only') = 'off' as w").then((r) => r.rows[0].w);
await markCutoff(operator);
await operator.query("select set_config('bahamberim.drain_cutoff', $1, false)", [started]);
const drained = await drainSinceCutoff(operator, { attempts: 20, pauseMs: 50 });
const writerAlive = await writer.query("select 1").then(() => true, () => false);
await operator.query("begin read write; do $$ begin execute format('alter role %I in database %I reset default_transaction_read_only', current_user, current_database()); end $$; commit");
console.log(JSON.stringify({ subMillisecondPart: us, msCutoffBefore, writableBefore, drained, writerAlive }));
await operator.end();
process.exit(writerAlive ? 1 : 0);
