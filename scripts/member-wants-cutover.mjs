import pg from "pg";

// No dotenv loading, startup hook, scheduler, event recorder or notification sender.
// The operator supplies the existing DATABASE_URL only after following the cutover runbook.
const mode = process.argv[2];
if (process.argv.length !== 4 || !["activate", "pause"].includes(mode) || process.argv[3] !== "--ack-240-cutover") {
  console.error("Usage: node scripts/member-wants-cutover.mjs activate|pause --ack-240-cutover");
  process.exitCode = 1;
} else if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL must be supplied by the authorized operator.");
  process.exitCode = 1;
} else {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, lock_timeout: 10_000, statement_timeout: 60_000 });
  try {
    await client.connect();
    const result = mode === "activate"
      ? await client.query("SELECT * FROM activate_member_wants()")
      : await client.query("UPDATE want_lifecycle SET active = false WHERE id = 1 RETURNING active");
    console.log(JSON.stringify(result.rows[0]));
  } catch {
    // SQL errors may contain connection details or user data. Report no raw exception.
    console.error("Cutover did not return confirmation. Inspect want_lifecycle in private diagnostics before retrying; a lost connection can hide a committed result.");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
