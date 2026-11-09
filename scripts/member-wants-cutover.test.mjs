import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

const run = (args, databaseUrl = "") => spawnSync(process.execPath, ["scripts/member-wants-cutover.mjs", ...args], {
  encoding: "utf8", env: { ...process.env, DATABASE_URL: databaseUrl },
});

test("cutover requires an exact explicit mode and acknowledgement before touching a connection", () => {
  for (const args of [[], ["activate"], ["pause"], ["convert", "--ack-240-cutover"], ["activate", "--ack-240-cutover", "extra"]]) {
    const result = run(args, "this-private-target-must-never-be-printed");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Usage:/);
    assert.equal(result.stdout, "");
    assert.doesNotMatch(result.stderr, /private-target/);
  }
});

test("acknowledged activation and pause require an operator-supplied connection", () => {
  for (const mode of ["activate", "pause"]) {
    const result = run([mode, "--ack-240-cutover"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /DATABASE_URL must be supplied/);
    assert.equal(result.stdout, "");
  }
});
