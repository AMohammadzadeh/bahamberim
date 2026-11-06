import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resumeRelease } from "./release-operation.mjs";
import { liaraReleaseAdapter } from "./release-liara.mjs";

// Shapes observed in #126 and documented at https://openapi.liara.ir/paas.yaml.
// Project/detail responses omit port/tag/message/sourceID; the app listing owns identity.
function fixture(withBaseline = false) {
  const config = { _id: "project-staging", type: "docker", envs: [{ key: "SECRET", value: "private-fixture" }] };
  const releases = [{ _id: "prior-release", tag: "v1", type: "DEPLOY", projectType: "docker", port: 3000, state: "READY", message: "prior", imageName: "registry/prior", disks: [] }];
  const bodies = [];
  const state = { id: "operation-1", source: "source-1" };
  let currentRelease = "prior-release";

  const http = url => ({ json: async () => {
    if (url === "v1/projects/staging") return { project: config };
    if (url === "v1/projects/staging/releases") return { currentRelease, releases };
    const listed = releases.find(r => url === `v1/releases/${r._id}`);
    return { release: listed && { _id: listed._id, type: "DEPLOY", projectType: listed.projectType, state: listed.state, disks: [] } };
  } });
  http.post = (url, { json }) => ({ json: async () => {
    assert.equal(url, "v2/projects/staging/releases");
    // Actual Liara rejects requests missing either required field.
    assert.equal(json.port, 3000, "port is required");
    assert.equal(json.type, "docker", "type is required");
    bodies.push(json);
    // #126: real Liara stores only the first 50 characters of a release message.
    releases.push({ _id: "release-1", tag: "v2", projectType: json.type, port: json.port, state: "BUILDING", message: json.message.slice(0, 50), imageName: "registry/accepted", disks: structuredClone(json.disks || []) });

    return { releaseID: "release-1" };
  } });
  const acceptedRelease = () => {
    // Retained accepted-create response/listing: new creation is disabled, but an
    // interrupted earlier operation must still reconcile and observe its release.
    const message = "b1:" + createHash("sha256").update(JSON.stringify(["bahamberim-release-v1", state.id, state.source])).digest("base64url");
    releases.push({ _id: "release-1", tag: "v2", projectType: "docker", port: 3000, state: "BUILDING", message: message.slice(0, 50) });
  };
  const deploymentBaseline = {
    version: 1, projectId: config._id, acknowledgedRelease: "prior-release", settingsSource: "accepted-create-request",
    release: { id: "prior-release", tag: "v1", message: "prior", imageName: "registry/prior", disks: [] },
    settings: { args: ["node", "--title=preserved", "server.js"], disks: [],
      healthCheck: { command: ["CMD", "node", "health.js"], interval: 30, timeout: 15, retries: 2, startPeriod: 5 },
      cron: null, platformConfig: {}, build: { cache: false, args: {}, dockerfile: "Dockerfile" } },
  };
  return { acceptedRelease, http, setCurrent: id => { currentRelease = id; }, adapter: liaraReleaseAdapter({ http, app: "staging", projectId: config._id,
    deploymentBaseline: withBaseline ? deploymentBaseline : undefined }), deploymentBaseline, config, releases, bodies, state };
}

test("release-bound accepted settings preserve a custom command without overwriting concurrent environment", async () => {
  const f = fixture(true);
  await f.adapter.validateDeployment();
  f.config.envs.push({ key: "CONCURRENT", value: "keep" });
  f.releases.push({ ...f.releases[0], _id: "environment-update", tag: "v2", type: "ENV_UPDATE" });
  f.setCurrent("environment-update");
  const release = await f.adapter.createRelease(f.state);
  assert.equal(release.id, "release-1");
  assert.deepEqual(f.bodies[0].args, ["node", "--title=preserved", "server.js"]);
  assert.deepEqual(f.bodies[0].healthCheck, f.deploymentBaseline.settings.healthCheck);
  assert.deepEqual(f.bodies[0].build, f.deploymentBaseline.settings.build);
  assert.equal(Object.hasOwn(f.bodies[0], "envs"), false);
  assert.equal(Object.hasOwn(f.bodies[0], "cron"), false, "explicitly absent original option stays absent");
  assert.equal(f.config.envs.find(e => e.key === "CONCURRENT").value, "keep");
});

test("explicit initialization establishes declared settings and captures an accepted baseline for the next release", async () => {
  const f = fixture();
  const initialization = { ...structuredClone(f.deploymentBaseline), settingsSource: "authorized-initialization" };
  initialization.settings.args = ["node", "--title=explicitly-approved", "server.js"];
  initialization.settings.disks = [{ name: "approved-disk", mountTo: "/data" }];
  const adapter = liaraReleaseAdapter({ http: f.http, app: "staging", projectId: f.config._id,
    configurationInitialization: initialization });
  const anchor = await adapter.inspectCurrent();
  assert.equal(anchor.release.id, "prior-release");
  assert.equal(Object.hasOwn(anchor, "settings"), false, "inspection cannot invent hidden settings");
  await adapter.validateDeployment();
  const release = await adapter.createRelease(f.state);
  assert.deepEqual(f.bodies[0].args, initialization.settings.args);
  assert.deepEqual(f.bodies[0].disks, initialization.settings.disks);
  assert.equal(Object.hasOwn(f.bodies[0], "envs"), false);
  await assert.rejects(adapter.acceptedBaseline({ ...f.state, release }), /active.*READY/i);
  f.releases[1].state = "READY"; f.setCurrent(release.id);
  const baseline = await adapter.acceptedBaseline({ ...f.state, release });
  assert.equal(baseline.settingsSource, "accepted-create-request");
  assert.equal(baseline.acknowledgedRelease, release.id);
  assert.deepEqual(baseline.settings, initialization.settings);
  const next = liaraReleaseAdapter({ http: f.http, app: "staging", projectId: f.config._id, deploymentBaseline: baseline });
  await next.validateDeployment();
  assert.equal(f.bodies.length, 1);
  assert.throws(() => liaraReleaseAdapter({ http: f.http, app: "staging", projectId: f.config._id,
    deploymentBaseline: f.deploymentBaseline, configurationInitialization: initialization }), /Choose/);
});

test("existing accepted releases still reconcile and observe without changing settings", async () => {
  const f = fixture(); const before = structuredClone(f.config);
  f.config.envs.push({ key: "CONCURRENT", value: "keep" });
  f.acceptedRelease();
  const release = await f.adapter.reconcileRelease(f.state);
  assert.equal(release.id, "release-1");
  assert.deepEqual(await f.adapter.observe(release), { state: "BUILDING" });
  assert.deepEqual(f.config, { ...before, envs: [...before.envs, { key: "CONCURRENT", value: "keep" }] });
  assert.equal(f.bodies.length, 0);
});

test("delayed listing never permits a replacement POST", async () => {
  const f = fixture(); assert.equal(await f.adapter.reconcileRelease(f.state), null); assert.equal(f.bodies.length, 0);
});

test("conflicting markers, changed source and foreign release identities fail closed", async () => {
  const f = fixture(); f.acceptedRelease(); const release = await f.adapter.reconcileRelease(f.state);
  assert.equal(await f.adapter.reconcileRelease({ ...f.state, source: "different-source" }), null);
  await assert.rejects(f.adapter.observe({ ...release, marker: "changed" }), /provenance/);
  await assert.rejects(f.adapter.observe({ ...release, id: "other-app" }), /selected app/);
  f.releases.push({ ...f.releases[1], _id: "duplicate" });
  await assert.rejects(f.adapter.reconcileRelease(f.state), /Conflicting/);
});

test("50-character service messages preserve full operation/source binding across lost responses", async () => {
  const f = fixture();
  f.state.id = "ee7ca489-82f6-495c-a400-87824c7cf6c2";
  f.state.source = "source-" + "a".repeat(1000);
  f.acceptedRelease();
  assert.ok(f.releases[1].message.length <= 50);
  const release = await f.adapter.reconcileRelease(f.state);
  assert.equal(release.id, "release-1");
  assert.equal(release.marker, f.releases[1].message);
  assert.deepEqual(await f.adapter.observe(release), { state: "BUILDING" });
  assert.equal(await f.adapter.reconcileRelease({ ...f.state, source: f.state.source + "b" }), null);
  assert.equal(await f.adapter.reconcileRelease({ ...f.state, id: "ee7ca489-82f6-495c-a400-87824c7cf6c3" }), null);
  f.releases[1].message = `bahamberim-operation:${f.state.id}:source-sha256:legacy`.slice(0, 50);
  assert.equal(await f.adapter.reconcileRelease(f.state), null);
  assert.equal(f.bodies.length, 0);
});

test("project identity and platform checks still run before configuration refusal", async () => {
  const f = fixture();
  f.releases[0].port = 8080;
  await assert.rejects(f.adapter.createRelease(f.state), /port 3000/);
  assert.equal(f.bodies.length, 0);
  f.releases[0].port = 3000; f.config._id = "recreated-project";
  await assert.rejects(f.adapter.createRelease(f.state), /project identity/);
  assert.equal(f.bodies.length, 0);
});

test("missing authoritative optional settings refuse release creation instead of resetting startup args", async () => {
  const f = fixture();
  await assert.rejects(f.adapter.createRelease(f.state), /configuration preservation unavailable/i);
  assert.equal(f.bodies.length, 0, "no create may reset the existing startup command");
});

test("configuration preservation is required before the operation uploads", async () => {
  const f = fixture();
  let uploads = 0;
  const frozenSha = "a".repeat(40);
  const services = {
    ...f.adapter,
    freeze: async () => frozenSha,
    prepare: async () => ({ sourceSha: frozenSha, runtimeSha256: "b".repeat(64) }),
    validate: async () => f.adapter.validateDeployment(),
    upload: async () => { uploads++; return "must-not-upload"; },
    readEnvironment: async () => { throw Error("must stop before environment handling"); },
  };
  let saved;
  await assert.rejects(resumeRelease({ services, input: { app: "staging" }, save: async state => { saved = structuredClone(state); } }), /configuration preservation unavailable/i);
  assert.equal(saved.phase, "prepared");
  assert.equal(uploads, 0);
  assert.equal(f.bodies.length, 0);
});

test("a deployment during upload refuses before create intent and retains the uploaded source", async () => {
  const f = fixture(true);
  let saved, uploads = 0;
  const frozenSha = "a".repeat(40);
  const services = {
    ...f.adapter, freeze: async () => frozenSha,
    prepare: async () => ({ sourceSha: frozenSha, runtimeSha256: "b".repeat(64) }),
    validate: async () => f.adapter.validateDeployment(), readEnvironment: async () => ({}), configure: async () => {},
    upload: async () => {
      uploads++;
      f.releases.push({ ...f.releases[0], _id: "other-deployment", tag: "v2", message: "other", imageName: "registry/other" });
      f.setCurrent("other-deployment");
      return "accepted-source";
    },
  };
  await assert.rejects(resumeRelease({ services, input: { app: "staging" }, save: async value => { saved = structuredClone(value); } }), /baseline changed/);
  assert.equal(saved.phase, "uploaded");
  assert.equal(saved.source, "accepted-source");
  assert.equal(uploads, 1);
  assert.equal(f.bodies.length, 0);
});

test("adoption refuses incomplete or unacknowledged settings and unexpected create fields", () => {
  const f = fixture();
  const invalid = [
    baseline => { delete baseline.settings.args; },
    baseline => { baseline.acknowledgedRelease = "other-release"; },
    baseline => { baseline.projectId = "other-project"; },
    baseline => { baseline.settings.envs = [{ key: "SECRET", value: "stale" }]; },
    baseline => { baseline.settings.build.envs = { SECRET: "stale" }; },
    baseline => { baseline.settings.build.dockerfile = "unvalidated.Dockerfile"; },
    baseline => { baseline.settings.cron = [{ command: "unsupported Docker cron" }]; },
    baseline => { baseline.settings.platformConfig = { guessed: true }; },
  ];
  for (const change of invalid) {
    const baseline = structuredClone(f.deploymentBaseline); change(baseline);
    assert.throws(() => liaraReleaseAdapter({ http: f.http, app: "staging", projectId: f.config._id, deploymentBaseline: baseline }), /baseline/i);
  }
  assert.equal(f.bodies.length, 0);
});

test("a matching image is insufficient to adopt another deploy or changed environment lineage", async () => {
  for (const edit of [
    row => { row.type = "DEPLOY"; },
    row => { row.imageName = "registry/changed"; },
    row => { row.message = "changed"; },
    row => { row.disks = [{ name: "other", path: "/data" }]; },
    row => { row.state = "BUILDING"; },
  ]) {
    const f = fixture(true);
    const row = { ...f.releases[0], _id: "next", tag: "v2", type: "ENV_UPDATE" }; edit(row);
    f.releases.push(row); f.setCurrent(row._id);
    await assert.rejects(f.adapter.createRelease(f.state), /baseline changed/);
    assert.equal(f.bodies.length, 0);
  }
});

test("an intervening same-image deployment cannot hide behind a later environment update", async () => {
  const f = fixture(true);
  f.releases.push({ ...f.releases[0], _id: "intervening-deployment", tag: "v2" });
  f.releases.push({ ...f.releases[0], _id: "latest-environment", tag: "v3", type: "ENV_UPDATE" });
  f.setCurrent("latest-environment");
  await assert.rejects(f.adapter.createRelease(f.state), /baseline.*changed/i);
  assert.equal(f.bodies.length, 0);
});

test("environment lineage must be complete and ordered, independent of listing order", async () => {
  for (const change of [
    rows => rows.splice(1, 1),
    rows => { rows[1].tag = "unordered"; },
    rows => { rows[1].tag = "v9007199254740993"; },
    rows => rows.push({ ...rows[1], _id: "duplicate-tag" }),
    rows => { rows[1].state = "BUILDING"; },
    rows => { rows[1].message = "changed"; },
  ]) {
    const f = fixture(true);
    f.releases.push({ ...f.releases[0], _id: "env-2", tag: "v2", type: "ENV_UPDATE" });
    f.releases.push({ ...f.releases[0], _id: "env-3", tag: "v3", type: "ENV_UPDATE" });
    f.setCurrent("env-3"); change(f.releases);
    await assert.rejects(f.adapter.createRelease(f.state), /baseline.*changed/i);
    assert.equal(f.bodies.length, 0);
  }
  const f = fixture(true);
  f.releases.unshift({ ...f.releases[0], _id: "env-3", tag: "v3", type: "ENV_UPDATE" });
  f.releases.push({ ...f.releases[1], _id: "env-2", tag: "v2", type: "ENV_UPDATE" });
  f.setCurrent("env-3");
  await f.adapter.validateDeployment();
  assert.equal(f.bodies.length, 0);
});

test("a preserved create with a lost response reconciles once without putting private settings in progress", async () => {
  const f = fixture(true); let saved, uploads = 0, creates = 0;
  const post = f.http.post;
  f.http.post = (...args) => ({ json: async () => { creates++; await post(...args).json(); throw Error("lost accepted response"); } });
  const services = {
    ...f.adapter, freeze: async () => "a".repeat(40),
    prepare: async () => ({ sourceSha: "a".repeat(40), runtimeSha256: "b".repeat(64) }),
    validate: async () => f.adapter.validateDeployment(), readEnvironment: async () => ({}), configure: async () => {},
    upload: async () => { uploads++; return "one-source"; }, verify: async () => ({ passed: true }), record: async () => {},
  };
  const run = () => resumeRelease({ state: saved, services, input: { app: "staging", deploymentBaseline: f.deploymentBaseline }, save: async value => { saved = structuredClone(value); } });
  assert.equal((await run()).status, "release-uncertain");
  assert.equal((await run()).status, "deployment-pending");
  assert.equal(uploads, 1); assert.equal(creates, 1);
  assert.equal(saved.release.id, "release-1");
  assert.ok(!JSON.stringify(saved).includes("--title=preserved"));
  f.deploymentBaseline.settings.args = ["changed"];
  await assert.rejects(run(), /Operation identity mismatch/);
});
