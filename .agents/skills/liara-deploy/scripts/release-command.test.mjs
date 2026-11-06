import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { main, releaseServices } from "./release.mjs";

test("production command prepares a concrete operation, then needs bound owner go and exact release confirmation", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-production-command-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), file = path.join(root, "configuration.json");
  await mkdir(repo);
  const config = { environment: "production", app: "baham-berim", projectId: "production-project", repo, directory,
    publicConfig: {}, verification: {}, databasePlan: { mode: "unchanged" } };
  let uploads = 0, creates = 0, probes = 0, records = 0;
  const output = [];
  const services = {
    freeze: async () => "a".repeat(40), prepare: async () => ({ sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }),
    validate: async () => {}, validateDeployment: async () => {}, readEnvironment: async () => ({}), configure: async () => {},
    upload: async () => { uploads++; return "known-upload"; }, createRelease: async () => { creates++; return { id: "production-release", tag: "v28" }; },
    observe: async () => ({ state: "READY" }), verify: async () => { probes++; return { passed: true }; },
    record: async () => { records++; },
  };
  const run = async () => {
    await writeFile(file, JSON.stringify(config));
    return main([file], { createServices: async () => services, write: value => output.push(value) });
  };
  try {
    assert.equal((await run()).status, "deployment-authorization-required");
    assert.deepEqual([uploads, creates, probes, records], [0, 0, 0, 0]);
    const state = JSON.parse(await readFile(path.join(directory, "operation.json")));
    config.productionAuthorization = { operationId: state.id, sourceSha: state.frozenSha, configuration: state.configuration,
      scope: "preserve", ownerGo: "unit-test authority only; no real rollout" };
    config.productionAuthorization.sourceSha = "c".repeat(40);
    assert.equal((await run()).status, "deployment-authorization-required");
    assert.equal(uploads, 0);
    config.productionAuthorization.sourceSha = state.frozenSha;
    config.productionAuthorization.configuration = "d".repeat(64);
    assert.equal((await run()).status, "deployment-authorization-required");
    assert.equal(uploads, 0);
    config.productionAuthorization.configuration = state.configuration;
    assert.equal((await run()).status, "release-confirmation-required");
    assert.deepEqual([uploads, creates, probes, records], [1, 1, 0, 0]);
    config.productionConfirmation = { operationId: state.id, sourceSha: state.frozenSha, releaseId: "other-release", tag: "v28", ownerGo: "unit-test exact-release confirmation" };
    assert.equal((await run()).status, "release-confirmation-required");
    assert.equal(probes, 0);
    config.productionConfirmation.releaseId = "production-release";
    assert.equal((await run()).status, "closeout-incomplete");
    assert.equal(records, 0, "production recording still needs the operation acknowledgement");
    config.recordAuthorization = state.id;
    assert.equal((await run()).status, "complete");
    assert.deepEqual([uploads, creates, probes, records], [1, 1, 1, 1]);
    assert.ok(output.length > 0);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("initializing unknown settings needs initialization scope, and frozen plan edits refuse resume", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-initialization-authority-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), file = path.join(root, "configuration.json");
  await mkdir(repo);
  const config = { environment: "production", app: "baham-berim", projectId: "production-project", repo, directory,
    databasePlan: { mode: "unchanged" }, configurationInitialization: { settingsSource: "authorized-initialization", settings: { args: ["declared-private-value"] } } };
  let uploads = 0;
  const services = { freeze: async () => "a".repeat(40), prepare: async () => ({ sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }),
    validate: async () => {}, validateDeployment: async () => {}, readEnvironment: async () => ({}), configure: async () => {},
    upload: async () => { uploads++; throw Error("modeled ambiguous upload"); }, reconcileUpload: async () => null };
  const run = async () => { await writeFile(file, JSON.stringify(config)); return main([file], { createServices: async () => services, write: () => {} }); };
  try {
    await run();
    const state = JSON.parse(await readFile(path.join(directory, "operation.json")));
    config.productionAuthorization = { operationId: state.id, sourceSha: state.frozenSha, configuration: state.configuration, scope: "preserve", ownerGo: "unit-test authority" };
    assert.equal((await run()).status, "deployment-authorization-required");
    assert.equal(uploads, 0);
    config.configurationInitialization.settings.args = ["changed-after-planning"];
    await assert.rejects(run(), /Operation identity mismatch/);
    assert.equal(uploads, 0);
    config.configurationInitialization.settings.args = ["declared-private-value"];
    config.productionAuthorization.scope = "initialize";
    assert.equal((await run()).status, "upload-uncertain");
    assert.equal((await run()).status, "upload-uncertain");
    assert.equal(uploads, 1);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("production inspection captures only an identity anchor without freezing, deploying or inventing settings", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-inspection-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), file = path.join(root, "configuration.json");
  await mkdir(repo);
  const anchor = { version: 1, projectId: "production-project", release: { id: "current-release", tag: "v27", message: "old", imageName: "registry/current", disks: [] } };
  try {
    await writeFile(file, JSON.stringify({ environment: "production", app: "baham-berim", projectId: anchor.projectId, repo, directory }));
    const result = await main(["inspect", file], { createServices: async () => ({ inspectCurrent: async () => anchor }), write: () => {} });
    assert.equal(result.status, "inspection-ready");
    assert.deepEqual(JSON.parse(await readFile(path.join(directory, "current-release-anchor.json"))), anchor);
    await assert.rejects(readFile(path.join(directory, "operation.json")), { code: "ENOENT" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("ambiguous production targets and missing migration evidence fail before service construction", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-invalid-target-"));
  const file = path.join(root, "configuration.json");
  let constructions = 0;
  const base = { environment: "production", app: "baham-berim", projectId: "production-project", repo: root, directory: path.join(root, "operation"), databasePlan: { mode: "unchanged" } };
  try {
    for (const config of [
      { ...base, environment: "staging", stagingContractAcknowledged: true },
      { ...base, app: "other-app" },
      { ...base, recordRepository: "somewhere/else" },
      { ...base, databasePlan: { mode: "migrations", ownerGo: "test-only" } },
      { ...base, databasePlan: undefined },
    ]) {
      await writeFile(file, JSON.stringify(config));
      await assert.rejects(main([file], { createServices: async () => { constructions++; throw Error("must not reach services"); } }));
    }
    assert.equal(constructions, 0);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("the production service factory refuses a helper from another checkout before contacting Liara", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-foreign-helper-"));
  try {
    await assert.rejects(releaseServices({ environment: "production", app: "baham-berim", projectId: "production-project",
      repo: root, directory: path.join(root, "private"), databasePlan: { mode: "unchanged" } }), /production helper.*main checkout/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("an old accepted staging operation resumes with its original input hash and no new upload", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-legacy-command-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), file = path.join(root, "configuration.json");
  await mkdir(repo); await mkdir(directory);
  const config = { repo, directory, app: "legacy-staging", projectId: "staging-project", publicConfig: {}, verification: {}, stagingContractAcknowledged: true };
  const legacyInput = { app: config.app, projectId: config.projectId, publicConfig: config.publicConfig, verification: config.verification };
  const state = { version: 1, id: "00000000-0000-4000-8000-000000000001", app: config.app, frozenSha: "a".repeat(40),
    configuration: createHash("sha256").update(JSON.stringify(legacyInput)).digest("hex"), phase: "observing", durations: {},
    artifact: { sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }, source: "old-upload", release: { id: "old-release", tag: "v3" } };
  let probes = 0, records = 0;
  try {
    await writeFile(file, JSON.stringify(config));
    await writeFile(path.join(directory, "operation.json"), JSON.stringify(state));
    const result = await main([file], { createServices: async () => ({
      observe: async () => ({ state: "READY" }), verify: async () => { probes++; return { passed: true }; },
      record: async () => { records++; },
    }), write: () => {} });
    assert.equal(result.status, "complete");
    assert.deepEqual([probes, records], [1, 1]);
    assert.equal(result.state.source, "old-upload");
    assert.equal(result.state.configuration, state.configuration);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("a confirmed production failure reuses its upload but needs new operation authority before retry", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-production-retry-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), file = path.join(root, "configuration.json");
  await mkdir(repo);
  const config = { environment: "production", app: "baham-berim", projectId: "production-project", repo, directory,
    databasePlan: { mode: "unchanged" } };
  let uploads = 0, creates = 0, terminal = "FAILED";
  const services = { freeze: async () => "a".repeat(40), prepare: async () => ({ sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }),
    validate: async () => {}, validateDeployment: async () => {}, readEnvironment: async () => ({}), configure: async () => {},
    upload: async () => { uploads++; return "retained-upload"; },
    createRelease: async () => { creates++; return { id: `release-${creates}`, tag: `v${creates}` }; },
    observe: async () => ({ state: terminal }) };
  const run = async () => { await writeFile(file, JSON.stringify(config)); return main([file], { createServices: async () => services, write: () => {} }); };
  try {
    const planned = (await run()).state;
    config.productionAuthorization = { operationId: planned.id, sourceSha: planned.frozenSha, configuration: planned.configuration, scope: "preserve", ownerGo: "unit-test authority" };
    assert.equal((await run()).status, "deployment-failed");
    config.retryAddressed = "#116";
    const retried = await run();
    assert.equal(retried.status, "deployment-authorization-required");
    assert.notEqual(retried.state.id, planned.id);
    assert.equal(retried.state.source, "retained-upload");
    assert.deepEqual([uploads, creates], [1, 1]);
    delete config.retryAddressed;
    config.productionAuthorization.operationId = retried.state.id;
    terminal = "READY";
    assert.equal((await run()).status, "release-confirmation-required");
    assert.deepEqual([uploads, creates], [1, 2]);
  } finally { await rm(root, { recursive: true, force: true }); }
});
