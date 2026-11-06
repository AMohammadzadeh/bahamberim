import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";
import { releaseServices } from "./release.mjs";

test("real service wiring captures an initialized request, permits historical closeout and refuses changed evidence", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-service-wiring-"));
  const repo = path.join(root, "repo"), directory = path.join(root, "operation"), cliRoot = path.join(root, "cli");
  await mkdir(repo); await mkdir(directory); await mkdir(path.join(cliRoot, "lib/services"), { recursive: true });
  await mkdir(path.join(cliRoot, "lib/utils"));
  try {
    await writeFile(path.join(cliRoot, "package.json"), JSON.stringify({ type: "module" }));
    // A CLI protocol boundary, never a real credential loader or network client.
    await writeFile(path.join(cliRoot, "lib/base.js"), `
      export const fixture = {
        project: { _id: "project-staging", type: "docker", envs: [] }, reads: 0, creates: [], currentRelease: "prior",
        releases: [{ _id: "prior", tag: "v1", type: "DEPLOY", state: "READY", projectType: "docker", port: 3000,
          message: "prior", imageName: "registry/prior", disks: [] }]
      };
      const http = url => ({ json: async () => {
        fixture.reads++;
        if (url === "v1/projects/wiring-staging") return { project: fixture.project };
        if (url === "v1/projects/wiring-staging/releases") return { releases: fixture.releases, currentRelease: fixture.currentRelease };
        throw Error("Unexpected modeled HTTP request");
      } });
      http.extend = () => http;
      http.post = (url, { json }) => ({ json: async () => {
        if (url !== "v2/projects/wiring-staging/releases") throw Error("Unexpected modeled POST");
        fixture.creates.push(structuredClone(json));
        fixture.releases.push({ _id: "accepted", tag: "v2", type: "DEPLOY", state: "BUILDING", projectType: "docker", port: 3000,
          message: json.message, imageName: "registry/accepted", disks: json.disks });
        return { releaseID: "accepted" };
      } });
      export default class Base { constructor() { this.got = http; } async setGotConfig() {} }
    `);
    for (const cliModule of ["services/upload.js", "utils/create-archive.js"]) {
      await writeFile(path.join(cliRoot, "lib", cliModule), 'export default () => { throw Error("No upload/archive permitted in this test"); };');
    }
    const { fixture } = await import(pathToFileURL(path.join(cliRoot, "lib/base.js")).href);
    const prior = fixture.releases[0];
    const config = { repo, directory, cliRoot, app: "wiring-staging", projectId: fixture.project._id, stagingContractAcknowledged: true,
      recordRepository: "fixture/releases", recordRepo: repo,
      configurationInitialization: { version: 1, projectId: fixture.project._id, settingsSource: "authorized-initialization",
        acknowledgedRelease: prior._id, release: { id: prior._id, tag: prior.tag, message: prior.message, imageName: prior.imageName, disks: [] },
        settings: { args: ["node", "--title=declared", "server.js"], disks: [], healthCheck: null, cron: null,
          platformConfig: {}, build: { cache: false, args: {}, dockerfile: "Dockerfile" } } } };
    const services = await releaseServices(config);
    const state = { id: "00000000-0000-4000-8000-000000000001", source: "known-upload", frozenSha: "a".repeat(40), configuration: "b".repeat(64) };
    state.release = await services.createRelease(state);
    await assert.rejects(services.captureBaseline(state), /active.*READY/i);
    await assert.rejects(readFile(path.join(directory, "deployment-baseline.json")), { code: "ENOENT" });
    fixture.releases[1].state = "READY"; fixture.currentRelease = "accepted";
    await services.captureBaseline(state);
    const capturedFile = path.join(directory, "deployment-baseline.json");
    const captured = JSON.parse(await readFile(capturedFile, "utf8"));
    assert.equal(captured.operationId, state.id); assert.equal(captured.sourceSha, state.frozenSha);
    assert.equal(captured.settingsSource, "accepted-create-request");
    assert.deepEqual(captured.settings, config.configurationInitialization.settings);
    assert.equal(Object.hasOwn(fixture.creates[0], "envs"), false);
    const nextConfig = { ...config, deploymentBaseline: captured };
    delete nextConfig.configurationInitialization;
    await (await releaseServices(nextConfig)).validateDeployment();
    fixture.releases.push({ ...fixture.releases[1], _id: "later", tag: "v3", message: "unrelated", imageName: "registry/later" });
    fixture.currentRelease = "later";
    const reads = fixture.reads;
    // The retained capture reaches the existing GitHub authority boundary, without
    // requiring this historical release to be current or touching Git/GitHub.
    await assert.rejects(services.record(state), /Exact operation recording authorization required/);
    assert.equal(fixture.reads, reads);
    captured.settings.args = ["changed"];
    await writeFile(capturedFile, JSON.stringify(captured));
    await assert.rejects(services.record(state), /Captured accepted baseline mismatch/);
    assert.equal(fixture.creates.length, 1);
  } finally {
    assert.equal(path.dirname(root), os.tmpdir());
    await rm(root, { recursive: true, force: true });
  }
});
