import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import test from "node:test";
import { checkEntry, publicBuildConfig, wrapperDockerfile, inventory, verifyArtifact } from "./runtime-artifact.mjs";
import { findCliRoot } from "./preflight.mjs";

let cliRoot;
try { cliRoot = findCliRoot(process.cwd()); } catch { /* CLI archive cases require an installed CLI. */ }
const base = `node@sha256:${"a".repeat(64)}`;

test("public configuration requires explicit decisions for every build ARG and excludes private config", () => {
  const dockerfile = "ARG NEXT_PUBLIC_SENTRY_DSN\nARG NEXT_PUBLIC_MAP_PROVIDER\n";
  assert.deepEqual(publicBuildConfig(dockerfile, { NEXT_PUBLIC_MAP_PROVIDER: "neshan", NEXT_PUBLIC_SENTRY_DSN: "" }), { NEXT_PUBLIC_MAP_PROVIDER: "neshan", NEXT_PUBLIC_SENTRY_DSN: "" });
  assert.throws(() => publicBuildConfig(dockerfile, {}), /Explicit public/);
  assert.throws(() => publicBuildConfig(dockerfile, { AUTH_SECRET: "must-not-escape" }), /Only declared public/);
  assert.throws(() => publicBuildConfig(dockerfile, { NEXT_PUBLIC_SENTRY_DSN: "\nRUN echo invalid", NEXT_PUBLIC_MAP_PROVIDER: "" }), /Explicit public/);
});

test("wrapper has no cloud install/build, pins the base and keeps UID1000", () => {
  const recipe = wrapperDockerfile(base);
  assert(recipe.includes(`FROM ${base}\n`));
  assert(recipe.includes("USER 1000:1000"));
  assert(recipe.includes("ADD runtime.tar /app/"));
  assert(!/^RUN /m.test(recipe));
  assert.throws(() => wrapperDockerfile("node:24-slim"), /digest/);
});

test("runtime policy allows traced dependencies but rejects private files, probes, links and extra source", () => {
  for (const file of ["node_modules/next/server.js", ".next/server/app/page.js", "public/welcome.webp", "drizzle/0000.sql", "server.js"]) checkEntry({ path: file, type: "File" }, true);
  for (const file of ["../escape", "/absolute", "C:/escape", ".env", "node_modules/.npmrc", ".next/.env.local", "public/probe.js", "public/secret.json", "src/app/page.tsx", "server.js.extra"]) assert.throws(() => checkEntry({ path: file, type: "File" }, true), undefined, file);
  for (const type of ["SymbolicLink", "Link", "FIFO"]) assert.throws(() => checkEntry({ path: "node_modules/linked", type }, true), /link\/special/);
  checkEntry({ path: "design-work/reference.png", type: "File" }, "source");
  checkEntry({ path: ".env.staging.example", type: "File" }, "source");
  assert.throws(() => checkEntry({ path: ".env.local", type: "File" }, "source"));
});

test("real tar inventory detects tampering and wrapper recipe changes", { skip: !cliRoot }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "artifact-test-"));
  try {
    const { c } = createRequire(path.join(cliRoot, "package.json"))("tar");
    const tree = path.join(root, "tree"); await mkdir(tree);
    await writeFile(path.join(tree, "server.js"), "fixture-runtime");
    const tar = path.join(root, "runtime.tar"); await c({ cwd: tree, file: tar }, ["server.js"]);
    const first = await inventory(tar, cliRoot, true);
    assert.equal(first.files.length, 1);
    const { createHash } = await import("node:crypto");
    const digest = createHash("sha256").update(await readFile(tar)).digest("hex");
    await writeFile(path.join(root, "manifest.json"), JSON.stringify({ version: 1, smoke: { passed: true, runtimeIdentical: true }, base, runtime: { sha256: digest, contentSha256: first.contentSha256 } }));
    await writeFile(path.join(root, "liara.json"), JSON.stringify({ app: "baham-berim", platform: "docker", port: 3000 }));
    await writeFile(path.join(root, "Dockerfile"), wrapperDockerfile(base));
    await verifyArtifact({ artifact: root, cliRoot });
    await writeFile(path.join(root, "Dockerfile"), wrapperDockerfile(base) + "RUN npm ci\n");
    await assert.rejects(verifyArtifact({ artifact: root, cliRoot }), /Wrapper differs/);
    await writeFile(path.join(tree, "server.js"), "different-runtime");
    await c({ cwd: tree, file: tar }, ["server.js"]);
    await assert.rejects(verifyArtifact({ artifact: root, cliRoot }), /digest mismatch/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
