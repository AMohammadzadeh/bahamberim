// Proves the PostgreSQL lock test can fail: removes the row lock from password sign-in, runs the
// login-first lock test and expects it to fail, then restores the file. Needs TEST_DATABASE_URL (CI).
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const file = "src/lib/core/credentials.ts";
const original = readFileSync(file, "utf8");
const lock = '.for("update")';
if (original.split(lock).length !== 2) {
  console.error(`expected exactly one ${lock} in ${file}`);
  process.exit(1);
}
if (!process.env.TEST_DATABASE_URL) {
  console.error("TEST_DATABASE_URL is not set: the lock test would be skipped, which proves nothing");
  process.exit(1);
}

writeFileSync(file, original.replace(lock, ""));
let result;
try {
  result = spawnSync(
    "npx",
    ["vitest", "run", "src/lib/core/credentials.pg.test.ts", "-t", "login holds the lock"],
    { encoding: "utf8", shell: true },
  );
} finally {
  writeFileSync(file, original);
}
process.stdout.write(result.stdout ?? "");
process.stderr.write(result.stderr ?? "");

if (result.status === 0) {
  console.error("the login-first lock test passed without FOR UPDATE: it does not detect a missing lock");
  process.exit(1);
}
const output = `${result.stdout}${result.stderr}`;
if (!output.includes("was never blocked by")) {
  console.error("the lock test failed, but not because the reset was never blocked: check the output above");
  process.exit(1);
}
console.log("ok: without FOR UPDATE the login-first lock test fails, as it must");
