import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { findCliRoot, isArtifact, preflight } from "./preflight.mjs";

let cliRoot;
try { cliRoot = findCliRoot(process.cwd()); } catch { /* Archive tests need the installed deployment CLI. */ }
async function fixture(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), "bahamberim-preflight-test-"));
  const put = async (file, content) => { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), content); };
  try {
    for (const [file, content] of Object.entries({
      "liara.json": JSON.stringify({ app: "baham-berim", platform: "docker", port: 3000 }),
      "package.json": JSON.stringify({ name: "fixture", version: "1.0.0" }),
      "package-lock.json": JSON.stringify({ name: "fixture", version: "1.0.0", lockfileVersion: 3, packages: { "": { name: "fixture", version: "1.0.0" } } }),
      Dockerfile: "FROM node:24-slim\n", "next.config.ts": "export default {};\n",
      "scripts/copy-maplibre-worker.mjs": "// fixture\n", "src/app/page.tsx": "export default () => null;\n",
      "public/welcome.webp": "required artwork", "public/icon.png": "required icon",
      "drizzle/meta/_journal.json": JSON.stringify({ entries: [{ tag: "0000_fixture" }] }),
      "drizzle/0000_fixture.sql": "SELECT 1;\n", ".env.local": "AUTH_SECRET=fixture-value-must-never-be-printed",
      ".liaraignore": ".env*\nnode_modules/\n.next*/\n.data/\ndesign-work/\noutput/\n",
    })) await put(file, content);
    await fn(root, put);
  } finally { await rm(root, { recursive: true, force: true }); }
}
const options = (source) => ({ source, cliRoot, archiveOnly: true });

test("identifies private/local files while allowing actual public assets and examples", () => {
  for (const file of [".env.local", "deploy.env.prod", "nested/.data/db", "output/preview.png", "design-work/mockup.webp", ".next-e2e/cache", "backup.dump.tar.gz", ".npmrc", ".codex/auth.json"]) assert.equal(isArtifact(file), true, file);
  for (const file of [".env.example", "deploy.env.example", "public/welcome.webp", "drizzle/0000.sql"]) assert.equal(isArtifact(file), false, file);
});

test("accepts a safe CLI archive, preserves source, and fingerprints content deterministically", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put("output/draft.png", "not runtime");
  const before = await readFile(path.join(root, "package-lock.json"), "utf8");
  const first = await preflight(options(root)); const second = await preflight(options(root));
  assert.equal(first.ok, true); assert.equal(first.readyForUpload, false);
  assert.equal(first.archive.contentSha256, second.archive.contentSha256);
  assert.equal(await readFile(path.join(root, "package-lock.json"), "utf8"), before);
  assert(!JSON.stringify(first).includes("fixture-value-must-never-be-printed"));
  await put("src/app/page.tsx", "export default () => 'changed';\n");
  assert.notEqual((await preflight(options(root))).archive.contentSha256, first.archive.contentSha256);
}));

test("rejects a secret that bypasses ignores", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put(".liaraignore", "output/\n"); const result = await preflight(options(root));
  assert.equal(result.ok, false); assert(result.issues.some((issue) => issue.includes(".env.local")));
  assert(!JSON.stringify(result).includes("fixture-value-must-never-be-printed"));
}));

test("rejects npm configuration without printing registry credentials", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put(".npmrc", "//registry.example.test/:_authToken=fixture-registry-token");
  const result = await preflight(options(root)); assert.equal(result.ok, false);
  assert(result.issues.some((issue) => issue.includes(".npmrc")));
  assert(!JSON.stringify(result).includes("fixture-registry-token"));
}));

test("exposes a full path inventory for reviewing artifacts outside recognized directories", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put("mockups/screen.webp", "review this non-runtime reference");
  const result = await preflight({ ...options(root), listFiles: true });
  assert.equal(result.ok, true); assert(result.archive.files.includes("mockups/screen.webp"));
  assert.equal(result.archive.files.length, result.archive.fileCount);
}));

test("catches Liara-ignore precedence that drops required assets or migrations", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put(".dockerignore", ".env*\n"); await put(".liaraignore", ".env*\n*.png\ndrizzle/*.sql\n");
  const result = await preflight(options(root)); assert.equal(result.ok, false);
  assert(result.issues.some((issue) => issue.includes("public/icon.png")));
  assert(result.issues.some((issue) => issue.includes("0000_fixture.sql")));
}));

test("rejects an oversized upload before any npm/network check", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put("public/large.bin", randomBytes(150000));
  const result = await preflight({ ...options(root), archiveOnly: false, npmVersion: "11.19.1", maxMiB: 0.05 });
  assert.equal(result.ok, false); assert.equal(result.linuxLock.skipped, true);
  assert(result.issues.some((issue) => issue.includes("project review budget")));
}));

test("rejects an unexpected app before packaging", { skip: !cliRoot }, async () => fixture(async (root, put) => {
  await put("liara.json", JSON.stringify({ app: "other-app", platform: "docker", port: 3000 }));
  await assert.rejects(preflight(options(root)), /Unexpected deployment target/);
}));
