import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { githubRecord, productionRepository } from "./release-record.mjs";

test("production closeout records the frozen SHA, declared initialization and backup facts without moving tags", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "release116-record-"));
  const state = { id: "operation", artifact: { sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }, release: { id: "release-28", tag: "v28" } };
  let tagSha, record, creates = 0, edits = 0;
  const execute = async (command, args) => {
    if (command === "git" && args[0] === "remote") return { stdout: `https://github.com/${productionRepository}.git` };
    if (command === "git" && args[0] === "ls-remote") return { stdout: tagSha ? `${tagSha}\trefs/tags/deploy-v28\n` : "" };
    assert.equal(command, "gh");
    assert.equal(args[args.indexOf("--repo") + 1], productionRepository);
    if (args[1] === "view") {
      if (!record) throw Object.assign(Error("missing"), { stderr: "release not found" });
      return { stdout: JSON.stringify(record) };
    }
    if (args[1] === "create") {
      assert.equal(args[args.indexOf("--target") + 1], state.artifact.sourceSha);
      creates++; tagSha = state.artifact.sourceSha;
    } else if (args[1] === "edit") edits++;
    else throw Error("Unexpected record command");
    record = { tagName: "deploy-v28", targetCommitish: state.artifact.sourceSha, body: await readFile(path.join(directory, "release-notes.md"), "utf8") };
    return { stdout: "" };
  };
  const options = { repo: directory, directory, authorization: state.id, configurationMode: "initialize", execute,
    databasePlan: { mode: "migrations", ownerGo: "private approval reference", backup: { name: "manual/completed.dump.tar.gz", completedAt: "2026-11-06T01:00:00.000Z", bytes: 1234 } } };
  try {
    await githubRecord(state, options);
    await githubRecord(state, options);
    assert.deepEqual([creates, edits], [1, 1]);
    assert.match(record.body, /Source: main @ a{40}/);
    assert.match(record.body, /owner-authorized settings initialized/);
    assert.match(record.body, /completed backup manual\/completed.dump.tar.gz, 1234 bytes/);
    assert.ok(!record.body.includes("private approval reference"));
    tagSha = "c".repeat(40);
    await assert.rejects(githubRecord(state, options), /Immutable deploy tag mismatch/);
    assert.deepEqual([creates, edits], [1, 1]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
