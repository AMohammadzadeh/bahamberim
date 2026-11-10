// The member-wants operator tool (drizzle/operations/member-wants.mjs) refuses before connecting. The PostgreSQL
// behaviour (fence, activation, pause, unfence) is in src/lib/core/member-wants-operations.pg.test.ts.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const TOOL = "drizzle/operations/member-wants.mjs";
const run = (args, databaseUrl = "") => spawnSync(process.execPath, [TOOL, ...args], {
  encoding: "utf8", env: { ...process.env, DATABASE_URL: databaseUrl }, timeout: 10_000,
});

test("every writing mode needs the exact acknowledgement; nothing is printed about the target", () => {
  for (const args of [[], ["activate"], ["pause"], ["fence"], ["unfence"], ["convert", "--ack-240-cutover"],
    ["activate", "--ack-240-cutover", "extra"], ["status", "--ack-240-cutover"], ["activate", "--ack"]]) {
    const result = run(args, "postgres://user:this-private-target-must-never-be-printed@db/x");
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.match(result.stderr, /Usage:/);
    assert.equal(result.stdout, "");
    assert.doesNotMatch(result.stderr, /private-target/);
  }
});

test("without the container's DATABASE_URL it stops before connecting", () => {
  for (const args of [["status"], ["fence", "--ack-240-cutover"], ["activate", "--ack-240-cutover"]]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /DATABASE_URL is missing/);
    assert.equal(result.stdout, "");
  }
});

test("a failed connection reports no connection details", () => {
  const result = run(["status"], "postgres://someone:hunter2-secret@127.0.0.1:1/nothing");
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, /hunter2|someone|127\.0\.0\.1/);
  assert.match(result.stderr, /did not complete/);
});

test("ships where the runtime image admits it and needs nothing the standalone server lacks", () => {
  // runtime-artifact.mjs admits only server.js, package.json, node_modules/, .next/, public/ and drizzle/
  assert.match(TOOL, /^drizzle\//);
  const source = readFileSync(TOOL, "utf8");
  // only pg (in the standalone node_modules) and Node's own built-ins
  const imports = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
  assert.deepEqual(imports.filter((name) => !name.startsWith("node:")), ["pg"]);
  // never part of migrations: drizzle only applies files listed in its journal
  const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
  assert.ok(journal.entries.every((entry) => !entry.tag.includes("operations")));
});
