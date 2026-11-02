import test from "node:test";
import assert from "node:assert/strict";
import { liaraReleaseAdapter } from "./release-liara.mjs";

function fixture() {
  const config = { envs: [{ key: "SECRET", value: "private-fixture" }], port: 3000, disks: [{ name: "disk" }], args: ["serve"], cron: [], healthCheck: { command: ["true"] } };
  const releases = []; const bodies = [];
  const state = { id: "operation-1", source: "source-1" };
  const http = url => ({ json: async () => url.startsWith("v1/projects/") ? { releases } : { release: releases.find(r => url.endsWith(r._id)) } });
  http.post = (url, { json }) => ({ json: async () => {
    assert.equal(url, "v2/projects/staging/releases");
    bodies.push(json);
    // Model the proposed omission contract explicitly. Real Liara acceptance is separate.
    for (const key of ["envs", "port", "disks", "args", "cron", "healthCheck"]) {
      if (Object.hasOwn(json, key)) config[key] = structuredClone(json[key]);
    }
    releases.push({ _id: "release-1", tag: "v1", state: "BUILDING", ...json });
    return { releaseID: "release-1" };
  } });
  return { adapter: liaraReleaseAdapter({ http, app: "staging" }), config, releases, bodies, state };
}

test("omission contract retains concurrent env and every configuration field", async () => {
  const f = fixture(); const before = structuredClone(f.config);
  f.config.envs.push({ key: "CONCURRENT", value: "keep" });
  const release = await f.adapter.createRelease(f.state);
  assert.deepEqual(f.bodies, [{ sourceID: "source-1", message: "bahamberim-operation:operation-1" }]);
  assert.deepEqual(f.config, { ...before, envs: [...before.envs, { key: "CONCURRENT", value: "keep" }] });
  assert.deepEqual(await f.adapter.reconcileRelease(f.state), release);
  assert.deepEqual(await f.adapter.observe(release), { state: "BUILDING" });
  assert.equal(f.bodies.length, 1);
});
test("delayed listing never permits a replacement POST", async () => {
  const f = fixture(); assert.equal(await f.adapter.reconcileRelease(f.state), null); assert.equal(f.bodies.length, 0);
});
test("conflicting marker, missing provenance and other-app observation fail closed", async () => {
  const f = fixture(); const release = await f.adapter.createRelease(f.state);
  delete f.releases[0].sourceID;
  await assert.rejects(f.adapter.reconcileRelease(f.state), /provenance/);
  f.releases.push({ ...f.releases[0], _id: "duplicate" });
  await assert.rejects(f.adapter.reconcileRelease(f.state), /Conflicting/);
  await assert.rejects(f.adapter.observe({ ...release, id: "other-app" }), /selected app/);
});
