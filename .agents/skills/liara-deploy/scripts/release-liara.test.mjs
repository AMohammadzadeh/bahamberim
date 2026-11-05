import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resumeRelease } from "./release-operation.mjs";
import { liaraReleaseAdapter } from "./release-liara.mjs";

// Shapes observed in #126 and documented at https://openapi.liara.ir/paas.yaml.
// Project/detail responses omit port/tag/message/sourceID; the app listing owns identity.
function fixture() {
  const config = { _id: "project-staging", type: "docker", envs: [{ key: "SECRET", value: "private-fixture" }] };
  const releases = [{ _id: "prior-release", tag: "v1", projectType: "docker", port: 3000, state: "READY", message: "prior" }];
  const bodies = [];
  const state = { id: "operation-1", source: "source-1" };

  const http = url => ({ json: async () => {
    if (url === "v1/projects/staging") return { project: config };
    if (url === "v1/projects/staging/releases") return { currentRelease: "prior-release", releases };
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
    releases.push({ _id: "release-1", tag: "v2", projectType: json.type, port: json.port, state: "BUILDING", message: json.message.slice(0, 50) });

    return { releaseID: "release-1" };
  } });
  const acceptedRelease = () => {
    // Retained accepted-create response/listing: new creation is disabled, but an
    // interrupted earlier operation must still reconcile and observe its release.
    const message = "b1:" + createHash("sha256").update(JSON.stringify(["bahamberim-release-v1", state.id, state.source])).digest("base64url");
    releases.push({ _id: "release-1", tag: "v2", projectType: "docker", port: 3000, state: "BUILDING", message: message.slice(0, 50) });
  };
  return { acceptedRelease, adapter: liaraReleaseAdapter({ http, app: "staging", projectId: config._id }), config, releases, bodies, state };
}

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
