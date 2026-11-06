import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resumeRelease, mergeEnvironment, recordRelease, withOperation, retryFailedRelease, recoverLock } from "./release-operation.mjs";

function fixture(overrides = {}) {
  let state; let uploads = 0; let creates = 0; let records = 0;
  const events = [];
  const services = {
    freeze: async () => "a".repeat(40),
    prepare: async () => ({ sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }),
    validate: async () => {}, validateDeployment: async () => {}, readEnvironment: async () => ({ SECRET: "never-log-me", OTHER: "keep" }),
    configure: async ({ merged }) => assert.equal(merged.OTHER, "keep"),
    upload: async () => { uploads++; return "source-1"; }, reconcileUpload: async () => null,
    createRelease: async () => { creates++; return { id: "release-1", tag: "v25" }; },
    reconcileRelease: async () => null,
    observe: async () => ({ state: "READY" }), verify: async () => ({ passed: true }),
    record: async () => { records++; events.push("record"); }, ...overrides,
  };
  return {
    services, events, get state() { return state; }, get uploads() { return uploads; }, get creates() { return creates; }, get records() { return records; },
    run: () => resumeRelease({ state, save: async (value) => { state = structuredClone(value); }, services,
      input: { app: "staging", changes: { NAMED: "changed" } }, report: (value) => events.push(value.status) }),
  };
}

test("repeated completed invocation creates one source, release and record, announces live first", async () => {
  const f = fixture();
  assert.equal((await f.run()).status, "complete");
  assert.equal((await f.run()).status, "complete");
  assert.equal(f.uploads, 1); assert.equal(f.creates, 1); assert.equal(f.records, 1);
  assert.deepEqual(f.events, ["live-verified", "record"]);
  assert.ok(!JSON.stringify(f.state).includes("never-log-me"));
});

test("production authority pauses before upload and exact-release confirmation pauses before probes", async () => {
  let deploymentApproved = false, releaseConfirmed = false, probes = 0;
  const f = fixture({ authorizeDeployment: async () => deploymentApproved,
    authorizeVerification: async () => releaseConfirmed,
    verify: async () => { probes++; return { passed: true }; } });
  assert.equal((await f.run()).status, "deployment-authorization-required");
  assert.equal(f.state.phase, "prepared");
  assert.equal(f.uploads, 0); assert.equal(f.creates, 0); assert.equal(probes, 0);
  deploymentApproved = true;
  assert.equal((await f.run()).status, "release-confirmation-required");
  assert.equal(f.state.phase, "verify");
  assert.equal(f.uploads, 1); assert.equal(f.creates, 1); assert.equal(probes, 0); assert.equal(f.records, 0);
  releaseConfirmed = true;
  assert.equal((await f.run()).status, "complete");
  assert.equal(f.uploads, 1); assert.equal(f.creates, 1); assert.equal(probes, 1); assert.equal(f.records, 1);
});

test("interrupted upload leaves durable intent and never automatically uploads again", async () => {
  let uploads = 0;
  const f = fixture({ upload: async () => { uploads++; throw Error("timeout secret"); } });
  assert.equal((await f.run()).status, "upload-uncertain");
  assert.equal((await f.run()).status, "upload-uncertain");
  assert.equal(uploads, 1); assert.equal(f.creates, 0);
  assert.equal(f.state.phase, "upload-intent");
});

test("interruption after server accepts upload reconciles known source without duplicate", async () => {
  let uploads = 0;
  const f = fixture({ upload: async () => { uploads++; throw Error(); }, reconcileUpload: async () => "accepted-source" });
  await f.run();
  assert.equal((await f.run()).status, "complete");
  assert.equal(f.state.source, "accepted-source"); assert.equal(uploads, 1);
});

test("release creation timeout reconciles same server operation", async () => {
  let creates = 0;
  const f = fixture({ createRelease: async () => { creates++; throw Error(); },
    reconcileRelease: async () => ({ id: "accepted-release", tag: "v25" }) });
  assert.equal((await f.run()).status, "release-uncertain");
  assert.equal((await f.run()).status, "complete");
  assert.equal(f.state.release.id, "accepted-release"); assert.equal(creates, 1); assert.equal(f.uploads, 1);
});

test("CLI observation timeout while server continues resumes same release", async () => {
  const observed = [];
  const f = fixture({ observe: async (release) => { observed.push(release.id); if (observed.length === 1) throw Error("timeout"); return { state: "READY" }; } });
  await assert.rejects(f.run());
  assert.equal((await f.run()).status, "complete");
  assert.deepEqual(observed, ["release-1", "release-1"]); assert.equal(f.uploads, 1);
});

test("pending server state retains operation rather than retrying", async () => {
  const f = fixture({ observe: async () => ({ state: "BUILDING" }) });
  assert.equal((await f.run()).status, "deployment-pending");
  assert.equal((await f.run()).status, "deployment-pending");
  assert.equal(f.uploads, 1); assert.equal(f.creates, 1);
});

test("confirmed terminal failure requires addressed cause and separate explicit retry", async () => {
  const f = fixture({ observe: async () => ({ state: "FAILED" }) });
  assert.equal((await f.run()).status, "deployment-failed");
  assert.equal((await f.run()).status, "deployment-failed");
  assert.equal(f.uploads, 1); assert.equal(f.records, 0);
});

test("failed verification retries checks without uploading or recording", async () => {
  const f = fixture({ verify: async () => ({ passed: false }) });
  assert.equal((await f.run()).status, "verification-failed");
  assert.equal(f.records, 0);
  f.services.verify = async () => ({ passed: true });
  assert.equal((await f.run()).status, "complete"); assert.equal(f.uploads, 1);
});

test("recording failure reports incomplete closeout after live notification", async () => {
  const f = fixture({ record: async () => { throw Error(); } });
  assert.equal((await f.run()).status, "closeout-incomplete");
  assert.deepEqual(f.events, ["live-verified"]);
  f.services.record = async () => {};
  assert.equal((await f.run()).status, "complete"); assert.equal(f.uploads, 1);
  assert.deepEqual(f.events, ["live-verified", "live-verified"]);
});

test("malformed complete state cannot bypass verification and recording", async () => {
  await assert.rejects(resumeRelease({ state: { version: 1, app: "staging", configuration: "a".repeat(64), phase: "complete" }, input: { app: "staging" } }), /Invalid/);
});

test("source identity changed during preparation refuses upload", async () => {
  const f = fixture({ prepare: async () => ({ sourceSha: "c".repeat(40), runtimeSha256: "b".repeat(64) }) });
  await assert.rejects(f.run(), /Frozen source/); assert.equal(f.uploads, 0);
});

test("latest environment merge preserves unrelated concurrent additions", () => {
  assert.deepEqual(mergeEnvironment({ OLD: "1", CONCURRENT: "2" }, { OLD: "3" }), { OLD: "3", CONCURRENT: "2" });
  assert.throws(() => mergeEnvironment({}, { BAD: null }));
});

test("configuration conflict refuses upload and remains resumable", async () => {
  const f = fixture({ configure: async () => { throw Error("concurrent environment edit"); } });
  await assert.rejects(f.run()); assert.equal(f.uploads, 0); assert.equal(f.state.phase, "prepared");
});

test("existing mismatched tag refuses record edits", async () => {
  const f = fixture(); await f.run();
  await assert.rejects(recordRelease(f.state, { resolveTag: async () => "wrong" }), /mismatch/);
});

test("record retry updates existing record and verifies exact tag and target", async () => {
  const f = fixture(); await f.run(); let updates = 0;
  const github = { resolveTag: async () => f.state.artifact.sourceSha, exists: async () => true,
    update: async () => { updates++; }, read: async () => ({ tagName: "deploy-v25", targetCommitish: f.state.artifact.sourceSha }) };
  await recordRelease(f.state, github); await recordRelease(f.state, github); assert.equal(updates, 2);
  github.read = async () => ({ tagName: "deploy-v25", targetCommitish: "main" });
  await assert.rejects(recordRelease(f.state, github), /readback/);
});

test("exclusive lock prevents concurrent operation and atomic state survives reopen", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "release-test-"));
  try {
    await withOperation(directory, async (_, save) => {
      await save({ phase: "upload-intent" });
      await assert.rejects(withOperation(directory, async () => {}), { code: "EEXIST" });
      assert.equal(JSON.parse(await readFile(path.join(directory, "operation.json"))).phase, "upload-intent");
    });
    await withOperation(directory, async (state) => assert.equal(state.phase, "upload-intent"));
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("explicit addressed retry reuses source and retains failed attempt; pending server refuses", async () => {
  const f = fixture({ observe: async () => ({ state: "FAILED" }) });
  await f.run();
  await assert.rejects(retryFailedRelease(f.state, async () => {}, f.services, ""));
  const next = await retryFailedRelease(f.state, async () => {}, f.services, "#116");
  assert.equal(next.source, f.state.source); assert.notEqual(next.id, f.state.id);
  assert.equal(next.phase, "uploaded"); assert.equal(next.attempts[0].release.id, "release-1");
  f.services.observe = async () => ({ state: "BUILDING" });
  await assert.rejects(retryFailedRelease(f.state, async () => {}, f.services, "#116"), /not confirmed/);
});
test("stale lock recovery rejects live owner, foreign host and mismatched nonce", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "release-recovery-"));
  try {
    const lock = { host: os.hostname(), pid: process.pid, nonce: "expected" };
    await writeFile(path.join(directory, "operation.lock"), JSON.stringify(lock));
    await assert.rejects(recoverLock(directory, "wrong"), /not proven/);
    await assert.rejects(recoverLock(directory, "expected"), /alive/);
    await writeFile(path.join(directory, "operation.lock"), JSON.stringify({ ...lock, host: "other" }));
    await assert.rejects(recoverLock(directory, "expected"), /not proven/);
    // Obtain a real terminated child PID, rather than assuming a particular PID is unused.
    const { spawn } = await import("node:child_process");
    const child = spawn(process.execPath, ["-e", ""], { stdio: "ignore" }); const pid = child.pid;
    await new Promise(resolve => child.on("exit", resolve));
    await writeFile(path.join(directory, "operation.lock"), JSON.stringify({ ...lock, pid }));
    await recoverLock(directory, "expected");
    await withOperation(directory, async () => {});
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("public operation entry point actually retries a failed release without another upload", async () => {
  const { runOperation } = await import("./release.mjs");
  const directory = await mkdtemp(path.join(os.tmpdir(), "release-entry-"));
  const f = fixture({ observe: async () => ({ state: "FAILED" }) });
  const input = { app: "staging", changes: { NAMED: "changed" } };
  try {
    const first = await runOperation({ directory, services: f.services, input });
    assert.equal(first.status, "deployment-failed");
    const next = await runOperation({ directory, services: f.services, input, retryAddressed: "#116" });
    assert.equal(next.state.attempts.length, 1); assert.equal(f.uploads, 1); assert.equal(f.creates, 2);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("local modeled lifecycle retains measured stage milliseconds", async t => {
  const f = fixture(); assert.equal((await f.run()).status, "complete");
  for (const stage of ["prepare", "upload", "create", "observe", "verify", "record"]) assert.ok(Number.isFinite(f.state.durations[stage]));
  t.diagnostic(`Local modeled stage milliseconds (not Liara): ${JSON.stringify(f.state.durations)}`);
});

test("GitHub recording requires exact per-operation authorization before any subprocess", async () => {
  const { githubRecord } = await import("./release-record.mjs");
  await assert.rejects(githubRecord({ id: "operation" }, { repo: "nonexistent", directory: "nonexistent" }), /authorization/);
});

for (const state of ["FAILED", "CANCELED", "UNHEALTHY", "TIMEDOUT"]) {
  test(`Liara terminal ${state} permits addressed retry without another upload`, async () => {
    const f = fixture({ observe: async () => ({ state }) });
    assert.equal((await f.run()).status, "deployment-failed");
    const next = await retryFailedRelease(f.state, async () => {}, f.services, "#116");
    assert.equal(next.phase, "uploaded");
    assert.equal(f.uploads, 1);
    assert.equal(next.attempts[0].release.id, "release-1");
  });
}

test("a baseline capture failure is distinct from live verification and resumes without another rollout", async () => {
  let canCapture = false, probes = 0;
  const f = fixture({ captureBaseline: async () => { if (!canCapture) throw Error("modeled current-release conflict"); },
    verify: async () => { probes++; return { passed: true }; } });
  assert.equal((await f.run()).status, "baseline-capture-failed");
  assert.equal(f.state.phase, "verify");
  assert.deepEqual([f.uploads, f.creates, probes, f.records], [1, 1, 0, 0]);
  canCapture = true;
  assert.equal((await f.run()).status, "complete");
  assert.deepEqual([f.uploads, f.creates, probes, f.records], [1, 1, 1, 1]);
});
