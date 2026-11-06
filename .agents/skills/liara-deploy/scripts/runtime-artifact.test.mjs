import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import os from "node:os";
import test from "node:test";
import { checkEntry, publicBuildConfig, wrapperDockerfile, localBuilderDockerfile, inventory, verifyArtifact, inspectUpload, toolEnvironment, resolveArtifactSource } from "./runtime-artifact.mjs";
import { findCliRoot } from "./preflight.mjs";

let cliRoot;
try { cliRoot = findCliRoot(process.cwd()); } catch { /* CLI archive cases require an installed CLI. */ }
const base = `node@sha256:${"a".repeat(64)}`;

test("artifact preparation keeps frozen main after it advances and refuses an unmerged source", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "artifact-frozen-main-"));
  const exec = promisify(execFile);
  const git = async (...args) => (await exec("git", args, { cwd: root, windowsHide: true })).stdout.trim();
  try {
    await git("init", "-b", "main");
    const commit = async text => { await writeFile(path.join(root, "source"), text); await git("add", "source"); await git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", text); return git("rev-parse", "HEAD"); };
    const first = await commit("frozen");
    const second = await commit("new-main");
    assert.equal(await resolveArtifactSource(root, first), first);
    assert.equal(await resolveArtifactSource(root), second);
    await git("switch", "-c", "unmerged");
    const unmerged = await commit("unmerged-change");
    await assert.rejects(resolveArtifactSource(root, unmerged), /failed/);
    await assert.rejects(resolveArtifactSource(root, "HEAD"), /Exact frozen/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("subprocess environment preserves tooling discovery and excludes inherited service configuration", () => {
  assert.deepEqual(toolEnvironment({ PATH: "tools", ProgramData: "plugins", APPDATA: "docker-config", AUTH_SECRET: "private", DB_PASSWORD: "private", DATABASE_URL: "private", PLACE_SEARCH_URL: "https://private", SENTRY_DSN: "private", NEXT_PUBLIC_MAP_PROVIDER: "private" }), { PATH: "tools", ProgramData: "plugins", APPDATA: "docker-config" });
});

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
  for (const type of ["Link", "FIFO"]) assert.throws(() => checkEntry({ path: "node_modules/linked", type }, true), /link\/special/);
  checkEntry({ path: ".next/node_modules/pg", type: "SymbolicLink", linkpath: "../../node_modules/pg" }, true);
  for (const linkpath of ["../../../escape", "/etc/passwd", "C:/private"]) assert.throws(() => checkEntry({ path: ".next/node_modules/pg", type: "SymbolicLink", linkpath }, true), /Escaping/);
  checkEntry({ path: "design-work/reference.png", type: "File" }, "source");
  checkEntry({ path: ".env.staging.example", type: "File" }, "source");
  assert.throws(() => checkEntry({ path: ".env.local", type: "File" }, "source"));
});

test("directory ownership and permissions participate in runtime identity", { skip: !cliRoot }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "artifact-metadata-"));
  try {
    const { Header } = createRequire(path.join(cliRoot, "package.json"))("tar");
    const archive = path.join(root, "directory.tar");
    const encode = (uid, mode) => {
      const header = new Header({ path: ".next/cache/", type: "Directory", uid, gid: uid, mode, size: 0 });
      header.encode(); return Buffer.concat([header.block, Buffer.alloc(1024)]);
    };
    await writeFile(archive, encode(1000, 0o755));
    const first = await inventory(archive, cliRoot, true);
    await writeFile(archive, encode(0, 0o700));
    assert.notEqual((await inventory(archive, cliRoot, true)).contentSha256, first.contentSha256);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("tar inventory rejects cyclic links and escapes hidden by intermediate symlinks", { skip: !cliRoot }, async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "artifact-links-"));
  try {
    const { Header } = createRequire(path.join(cliRoot, "package.json"))("tar");
    const archive = path.join(root, "links.tar");
    const put = async (links) => {
      const blocks = links.map(([file, target]) => {
        const header = new Header({ path: file, type: "SymbolicLink", linkpath: target, size: 0, mode: 0o777 });
        header.encode(); return header.block;
      });
      await writeFile(archive, Buffer.concat([...blocks, Buffer.alloc(1024)]));
    };
    await put([[".next/a", "b"], [".next/b", "a"]]);
    await assert.rejects(inventory(archive, cliRoot, true), /cycle/);
    await put([[".next/a", "../node_modules/root/up/../.."], ["node_modules/root/up", ".."]]);
    await assert.rejects(inventory(archive, cliRoot, true), /Escaping runtime link chain/);
  } finally { await rm(root, { recursive: true, force: true }); }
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
    await rm(tree, { recursive: true });
    const upload = await inspectUpload({ artifact: root, cliRoot });
    assert.equal(upload.files.length, 3);
    await writeFile(path.join(root, "unexpected.txt"), "not approved");
    await assert.rejects(inspectUpload({ artifact: root, cliRoot }), /Unexpected wrapper upload/);
    await rm(path.join(root, "unexpected.txt"));
    await writeFile(path.join(root, "Dockerfile"), wrapperDockerfile(base) + "RUN npm ci\n");
    await assert.rejects(verifyArtifact({ artifact: root, cliRoot }), /Wrapper differs/);
    await mkdir(tree);
    await writeFile(path.join(tree, "server.js"), "different-runtime");
    await c({ cwd: tree, file: tar }, ["server.js"]);
    await assert.rejects(verifyArtifact({ artifact: root, cliRoot }), /digest mismatch/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("runtime smoke fetches the actual Welcome route and rejects unavailable routes", async () => {
  const { runtimeSmokeScript } = await import("./runtime-artifact.mjs");
  const { runInNewContext } = await import("node:vm");
  const seen = [];
  const context = {
    require: () => ({ constants: { W_OK: 2 }, accessSync: () => {} }),
    process: { getuid: () => 1000, exit: () => { throw Error("smoke failed"); } },
    fetch: async url => { seen.push(new URL(url).pathname); return { ok: ["/", "/api/health", "/_next/image"].includes(new URL(url).pathname), json: async () => ({ ok: true }) }; },
  };
  await runInNewContext(runtimeSmokeScript, context);
  assert(seen.includes("/"));
  await assert.rejects(runInNewContext(runtimeSmokeScript, { ...context, fetch: async () => ({ ok: false }) }), /smoke failed/);
});

test("only the local builder caches npm; production and uploaded recipes retain legacy compatibility", async () => {
  const source = await readFile(new URL("../../../../Dockerfile", import.meta.url), "utf8");
  assert.ok(!source.includes("--mount="));
  const recipe = localBuilderDockerfile(source, base);
  const cached = "RUN --mount=type=cache,id=bahamberim-npm,target=/root/.npm,sharing=locked npm ci";
  assert.ok(recipe.includes(cached));
  assert.equal(recipe.replace(cached, "RUN npm ci").replaceAll(`FROM ${base}`, "FROM node:24-slim"), source);
  assert.ok(!wrapperDockerfile(base).includes("--mount="));
  assert.throws(() => localBuilderDockerfile(source.replace("RUN npm ci", "RUN npm install"), base), /dependency install/);
});
