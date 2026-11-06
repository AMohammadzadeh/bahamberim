import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { findCliRoot } from "./preflight.mjs";
import { inventory, wrapperDockerfile } from "./runtime-artifact.mjs";
import { verifyDeployment } from "./release.mjs";

const cliRoot = findCliRoot(process.cwd());
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

for (const environment of ["staging", "production"]) test(`116 ${environment} adapter runs final 115 API with tar identity, preserves failed reports and refuses changed provenance`, async () => {
  // Modeled HTTP receiver/browser boundary, real artifact inventory and verifier API.
  const root = await mkdtemp(path.join(os.tmpdir(), "release116-contract-"));
  const artifact = path.join(root, "artifact");
  const source = path.join(root, "source");
  let stale = false, probes = 0, requests = 0;
  const browserId = "b".repeat(32), serverId = "d".repeat(32), serverTrace = "c".repeat(32);
  const server = createServer((request, response) => {
    response.setHeader("Content-Type", "application/json");
    const url = request.url;
    const kind = url.includes(browserId) ? "browser" : "server";
    const event = { groupID: "1", project: 1, platform: kind === "browser" ? "javascript" : "node", user: { ip_address: "[Filtered]" }, contexts: { trace: { trace_id: kind === "browser" ? browserId : serverTrace } }, exception: { values: [{ stacktrace: { frames: [{ filename: "app.js", lineno: 1 }] } }] } };
    if (url === "/api/health") response.end(JSON.stringify({ ok: true }));
    else if (url.startsWith("/_next/static/")) response.end(stale ? "stale" : bundle);
    else if (url.includes("/events/?")) response.end(JSON.stringify([{ eventID: browserId }, { eventID: serverId }]));
    else if (url.includes("/events/")) response.end(JSON.stringify(event));
    else response.end(JSON.stringify({ id: "1" }));
  });
  let bundle;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const receiver = `http://127.0.0.1:${server.address().port}`;
    const origin = environment === "production" ? "https://app.example.invalid" : receiver;
    const errorOrigin = environment === "production" ? "https://errors.example.invalid" : receiver;
    bundle = `const dsn="${errorOrigin.replace("://", "://abc@")}/1"`;
    await mkdir(path.join(source, ".next/static"), { recursive: true });
    await mkdir(artifact);
    await writeFile(path.join(source, ".next/BUILD_ID"), "contract-build");
    await writeFile(path.join(source, ".next/static/app.js"), bundle);
    await createRequire(path.join(cliRoot, "package.json"))("tar").c({ file: path.join(artifact, "runtime.tar"), cwd: source }, ["."]);
    const runtime = await inventory(path.join(artifact, "runtime.tar"), cliRoot, true);
    const manifest = { version: 1, sourceSha: "a".repeat(40), base: "node@sha256:" + "a".repeat(64), smoke: { passed: true, runtimeIdentical: true }, runtime: { ...runtime, sha256: hash(await readFile(path.join(artifact, "runtime.tar"))) } };
    await writeFile(path.join(artifact, "manifest.json"), JSON.stringify(manifest));
    await writeFile(path.join(artifact, "Dockerfile"), wrapperDockerfile(manifest.base));
    await writeFile(path.join(artifact, "liara.json"), JSON.stringify({ app: "baham-berim", platform: "docker", port: 3000 }));
    const input = { environment, authorization: environment === "production" ? "release116" : undefined, state: { artifact: { directory: artifact, sourceSha: manifest.sourceSha, runtimeSha256: manifest.runtime.sha256 }, release: { id: "release116" } }, cliRoot, directory: root, token: "private-fixture-token", verification: { origins: [origin], routes: [{ path: "/", text: "Welcome" }], glitchtip: { origin: errorOrigin, organization: "fixture", project: "fixture", projectId: "1" }, attempts: 2, delayMs: 0, timeoutMs: 1000 } };
    const options = { fetchImpl: (url, options) => {
      requests++;
      // All network I/O stays on our loopback receiver, including the modeled HTTPS case.
      const selected = new URL(url);
      assert.ok([origin, errorOrigin].includes(selected.origin));
      return fetch(receiver + selected.pathname + selected.search, options);
    }, browserProbe: async ({ target }) => {
      assert.equal(target.environment, environment);
      assert.equal(target.buildId, "contract-build"); assert.equal(target.release, "release116"); assert.equal(target.sourceSha, manifest.sourceSha);
      assert.equal(target.assets[0].sha256, hash(bundle));
      if (++probes === 1) throw Error("stale_build"); // Final115 retries rendered identity.
      return { buildId: target.buildId, browserId, serverTrace };
    } };
    if (environment === "production") {
      await assert.rejects(verifyDeployment({ ...input, authorization: undefined }, options), /production_authorization_required/);
      await assert.rejects(verifyDeployment({ ...input, authorization: "another-release" }, options), /production_authorization_required/);
      assert.deepEqual([requests, probes], [0, 0], "exact release authorization precedes network and browser probes");
    }
    assert.deepEqual(await verifyDeployment(input, options), { passed: true });
    assert.equal(probes, 2);
    let report = JSON.parse(await readFile(path.join(root, "verification.json")));
    assert.equal(report.ok, true); assert.ok(!JSON.stringify(report).includes(input.token));
    stale = true;
    assert.deepEqual(await verifyDeployment(input, options), { passed: false });
    assert.equal(probes, 2);
    report = JSON.parse(await readFile(path.join(root, "verification.json")));
    assert.equal(report.ok, false); assert.ok(report.results.some(result => result.reason === "stale_build"));
    input.state.artifact.sourceSha = "e".repeat(40);
    await assert.rejects(verifyDeployment(input, options), /provenance changed/);
    await writeFile(path.join(artifact, "runtime.tar"), "changed");
    await assert.rejects(verifyDeployment(input, options));
  } finally {
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  }
});

