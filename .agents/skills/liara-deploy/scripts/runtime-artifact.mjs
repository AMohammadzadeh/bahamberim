// Build once locally; Liara receives only a pinned base and the tested /app tree.
import { createHash, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findCliRoot, isArtifact, preflight } from "./preflight.mjs";

const hash = (data) => createHash("sha256").update(data).digest("hex");
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
export const toolEnvironment = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([key]) => /^(PATH|PATHEXT|ComSpec|SystemRoot|SystemDrive|WINDIR|TEMP|TMP|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES(?:\(X86\))?|COMMONPROGRAMFILES(?:\(X86\))?|DOCKER_HOST|DOCKER_CONTEXT|DOCKER_CONFIG)$/i.test(key)));

// Keep subprocess diagnostics private: Docker may echo public build values and
// build scripts may print configuration. Errors name only the failing operation.
async function run(command, args, options = {}) {
  const { diagnosticFile, ...spawnOptions } = options;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...spawnOptions, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let output = ""; let diagnostic = "";
    child.stdout.on("data", (data) => { output += data; });
    child.stderr.on("data", (data) => { if (diagnosticFile) diagnostic += data; });
    child.on("error", () => reject(Error(`Cannot start ${command}`)));
    child.on("close", async (code) => {
      if (code === 0) return resolve(output.trim());
      if (diagnosticFile) await writeFile(diagnosticFile, diagnostic).catch(() => {});
      reject(Error(`${command} ${args[0]} failed; inspect locally without sharing configuration${diagnosticFile ? ` (${diagnosticFile})` : ""}`));
    });
  });
}

export function publicBuildConfig(dockerfile, config) {
  const names = [...dockerfile.matchAll(/^ARG (NEXT_PUBLIC_\w+)\s*$/gm)].map((m) => m[1]).sort();
  if (!names.length || Object.keys(config).some((key) => !names.includes(key))) throw Error("Only declared public Docker build arguments are accepted");
  for (const name of names) if (typeof config[name] !== "string" || /[\r\n\0]/.test(config[name])) throw Error(`Explicit public build value required: ${name}`);
  return Object.fromEntries(names.map((name) => [name, config[name]]));
}

export function localBuilderDockerfile(source, base) {
  if (!source.includes("FROM node:24-slim")) throw Error("Review changed builder base before packaging");
  if ([...source.matchAll(/^RUN npm ci\r?$/gm)].length !== 1) throw Error("Review changed dependency install before local caching");
  return source.replaceAll("FROM node:24-slim", "FROM " + base)
    .replace(/^RUN npm ci(\r?)$/m, "RUN --mount=type=cache,id=bahamberim-npm,target=/root/.npm,sharing=locked npm ci$1");
}

export function wrapperDockerfile(base) {
  if (!/^node@sha256:[a-f0-9]{64}$/.test(base)) throw Error("A resolved Node base digest is required");
  return `FROM ${base}\nWORKDIR /app\nADD runtime.tar /app/\nENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0\nUSER 1000:1000\nEXPOSE 3000\nCMD ["node", "server.js"]\n`;
}

export function checkEntry(entry, runtime = false) {
  const file = entry.path.replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/$/, "");
  if (!file || file === ".") return;
  if (/^(?:\/|[A-Za-z]:)/.test(file) || file.split("/").includes("..")) throw Error("Unsafe archive path");
  if (entry.type === "SymbolicLink" && runtime === true) {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), entry.linkpath || ""));
    if (!entry.linkpath || /^(?:\/|[A-Za-z]:)/.test(entry.linkpath) || target === ".." || target.startsWith("../") || entry.linkpath.includes("\\")) throw Error(`Escaping runtime link: ${file}`);
    checkEntry({ path: target, type: "Directory" }, true);
  } else if (!["File", "Directory"].includes(entry.type)) throw Error(`Archive link/special entry rejected: ${file}`);
  const privateSource = /(^|\/)(?:\.env(?![^/]*\.example$)[^/]*|\.npmrc|\.netrc|\.liara-auth\.json|\.aws|\.ssh)(?:\/|$)/.test(file);
  const localMaterial = /(^|\/)(?:probes?)(?:[./_-]|$)|(^|\/)(?:credentials?|secrets?)(?:\/|\.(?:json|txt|ya?ml)$)/i.test(file);
  if ((runtime === false && isArtifact(file)) || privateSource || localMaterial || /\.(pem|key|p12|pfx)$/i.test(file)) throw Error(`Private/local/probe path rejected: ${file}`);
  if (runtime === true && !/^(?:server\.js$|package\.json$|node_modules(?:\/|$)|\.next(?:\/|$)|public(?:\/|$)|drizzle(?:\/|$))/.test(file)) throw Error(`Unexpected runtime path: ${file}`);
}

export async function inventory(archive, cliRoot, runtime = false) {
  const { t } = createRequire(path.join(cliRoot, "package.json"))("tar");
  const files = []; const directories = []; const links = []; const seen = new Set(); const issues = [];
  await t({ file: archive, onReadEntry(entry) {
    try { checkEntry(entry, runtime); } catch (error) { issues.push(error.message); }
    if (entry.type === "Directory") directories.push({ file: entry.path.replace(/^\.\//, "").replace(/\/$/, ""), mode: entry.mode, uid: entry.uid, gid: entry.gid });
    if (entry.type === "SymbolicLink") links.push({ file: entry.path.replace(/^\.\//, ""), target: entry.linkpath, mode: entry.mode, uid: entry.uid, gid: entry.gid });
    if (entry.type !== "File") return;
    const file = entry.path.replace(/^\.\//, "");
    if (seen.has(file)) issues.push("Duplicate archive file");
    seen.add(file);
    const digest = createHash("sha256");
    entry.on("data", (data) => digest.update(data));
    entry.on("end", () => files.push({ file, bytes: entry.size, mode: entry.mode, uid: entry.uid, gid: entry.gid, sha256: digest.digest("hex") }));
  } });
  if (issues.length) throw Error(issues.join("; "));
  files.sort((a, b) => a.file.localeCompare(b.file, "en"));
  directories.sort((a, b) => a.file.localeCompare(b.file, "en"));
  links.sort((a, b) => a.file.localeCompare(b.file, "en"));
  // Resolve complete chains, including a link used as a parent directory.
  for (const link of links) {
    const pending = link.file.split("/"); const resolved = []; let hops = 0;
    while (pending.length) {
      const part = pending.shift();
      if (!part || part === ".") continue;
      if (part === "..") {
        if (!resolved.length) throw Error("Escaping runtime link chain");
        resolved.pop(); continue;
      }
      const hop = links.find((candidate) => candidate.file === [...resolved, part].join("/"));
      if (hop) {
        if (++hops > 40) throw Error("Runtime link cycle or excessive chain");
        pending.unshift(...hop.target.split("/"));
      } else resolved.push(part);
    }
    checkEntry({ path: resolved.join("/"), type: "Directory" }, runtime);
  }
  return { files, directories, links, contentSha256: hash(JSON.stringify({ files, directories, links })) };
}

// Stream tar bytes to disk, preserving Linux metadata on Windows.
async function runtimeTar(image, archive) {
  const id = await run("docker", ["create", image]);
  try {
    const { open } = await import("node:fs/promises");
    const handle = await open(archive, "wx");
    try {
      await new Promise((resolve, reject) => {
        const child = spawn("docker", ["cp", `${id}:/app/.`, "-"], { stdio: ["ignore", handle.fd, "ignore"] });
        child.on("error", reject); child.on("close", (code) => code === 0 ? resolve() : reject(Error("Runtime export failed")));
      });
    } finally { await handle.close(); }
  } finally { await run("docker", ["rm", id]); }
}

export async function verifyArtifact({ artifact, cliRoot }) {
  const manifest = await json(path.join(artifact, "manifest.json"));
  if (manifest.version !== 1 || manifest.smoke?.passed !== true || manifest.smoke?.runtimeIdentical !== true) throw Error("Completed runtime smoke evidence required");
  const runtime = await inventory(path.join(artifact, "runtime.tar"), cliRoot, true);
  if (runtime.contentSha256 !== manifest.runtime.contentSha256 || hash(await readFile(path.join(artifact, "runtime.tar"))) !== manifest.runtime.sha256) throw Error("Runtime digest mismatch");
  const dockerfile = await readFile(path.join(artifact, "Dockerfile"), "utf8");
  if (dockerfile !== wrapperDockerfile(manifest.base)) throw Error("Wrapper differs from supported recipe");
  const target = await json(path.join(artifact, "liara.json"));
  if (target.app !== "baham-berim" || target.platform !== "docker" || target.port !== 3000) throw Error("Unexpected artifact deployment target");
  return manifest;
}

export async function resolveArtifactSource(repo, frozenSha) {
  const main = await run("git", ["rev-parse", "refs/heads/main^{commit}"], { cwd: repo });
  if (frozenSha === undefined) return main;
  if (!/^[a-f0-9]{40}$/.test(frozenSha)) throw Error("Exact frozen main commit required");
  await run("git", ["merge-base", "--is-ancestor", frozenSha, main], { cwd: repo });
  return frozenSha;
}

export async function prepareArtifact({ repo = ".", outputParent = os.tmpdir(), publicConfig, cliRoot, sourceSha: frozenSha } = {}) {
  repo = path.resolve(repo);
  const sourceSha = await resolveArtifactSource(repo, frozenSha);
  const toolSha = await run("git", ["rev-parse", "HEAD"], { cwd: repo });
  cliRoot = findCliRoot(repo, cliRoot);
  const root = await mkdtemp(path.join(path.resolve(outputParent), "bahamberim-artifact-"));
  // Generated files belong outside every checkout, keeping lint and other agents untouched.
  const relative = path.relative(repo, root);
  if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== "..") throw Error("Output must be outside the checkout");
  const source = path.join(root, "source"); const artifact = path.join(root, "artifact");
  await mkdir(source); await mkdir(artifact);
  const tag = `bahamberim-artifact-${randomUUID()}`;
  const built = `${tag}:built`; const final = `${tag}:verified`;
  try {
    const archive = path.join(root, "source.tar");
    await run("git", ["archive", "--format=tar", `--output=${archive}`, sourceSha], { cwd: repo });
    const { x } = createRequire(path.join(cliRoot, "package.json"))("tar");
    // Inspect before extracting; source links cannot read outside the frozen archive.
    await inventory(archive, cliRoot, "source");
    await x({ file: archive, cwd: source });
    const originalDockerfile = await readFile(path.join(source, "Dockerfile"), "utf8");
    const config = publicBuildConfig(originalDockerfile, publicConfig);
    await run("docker", ["pull", "--platform=linux/amd64", "node:24-slim"]);
    const base = JSON.parse(await run("docker", ["image", "inspect", "node:24-slim"]))[0].RepoDigests.find((v) => v.startsWith("node@sha256:"));
    const npmVersion = await run("docker", ["run", "--rm", "--platform=linux/amd64", base, "npm", "--version"]);
    const sourceCheck = await preflight({ source, cliRoot, npmVersion, listFiles: true });
    if (!sourceCheck.readyForUpload) throw Error(`Source preflight failed: ${sourceCheck.issues.join("; ")}`);
    // Only the local Linux builder uses BuildKit; Liara receives the legacy-compatible wrapper.
    await writeFile(path.join(source, "Dockerfile"), localBuilderDockerfile(originalDockerfile, base));
    const env = toolEnvironment();
    await run("docker", ["build", "--platform=linux/amd64", "-t", built, ...Object.entries(config).flatMap(([key, value]) => ["--build-arg", `${key}=${value}`]), source], { env });
    const builtIdentity = JSON.parse(await run("docker", ["image", "inspect", built]))[0].Id;
    await runtimeTar(built, path.join(artifact, "runtime.tar"));
    const runtime = await inventory(path.join(artifact, "runtime.tar"), cliRoot, true);
    await writeFile(path.join(artifact, "Dockerfile"), wrapperDockerfile(base));
    await writeFile(path.join(artifact, "liara.json"), JSON.stringify({ app: "baham-berim", platform: "docker", port: 3000 }));
    await run("docker", ["build", "--platform=linux/amd64", "-t", final, artifact]);
    const roundtrip = path.join(root, "roundtrip.tar"); await runtimeTar(final, roundtrip);
    if ((await inventory(roundtrip, cliRoot, true)).contentSha256 !== runtime.contentSha256) throw Error("Wrapper changed runtime bytes/ownership/modes");
    await writeFile(path.join(root, "build-evidence.json"), JSON.stringify({ sourceSha, base, builtIdentity, runtimeIdentical: true, runtimeSha256: hash(await readFile(path.join(artifact, "runtime.tar"))), contentSha256: runtime.contentSha256, fileCount: runtime.files.length, directoryCount: runtime.directories.length, linkCount: runtime.links.length }, null, 2));
    // Uses only fresh local staging data and fixture secrets, never inherited config.
    const smoke = await smokeArtifact({ image: final, root, repo: source });
    const manifest = { version: 1, sourceSha, sourceArchiveSha256: hash(await readFile(archive)), packageLockSha256: sourceCheck.packageLockSha256,
      packaging: { toolSha, helperSha256: hash(await readFile(fileURLToPath(import.meta.url))), recipe: "pinned-node-runtime-wrapper-v1", dockerfileSha256: hash(wrapperDockerfile(base)), sourceDockerfileSha256: hash(originalDockerfile) },
      base, builder: { platform: "linux/amd64", npmVersion, image: builtIdentity }, publicBuild: { names: Object.keys(config), sha256: hash(JSON.stringify(config)) },
      runtime: { sha256: hash(await readFile(path.join(artifact, "runtime.tar"))), contentSha256: runtime.contentSha256, files: runtime.files, directories: runtime.directories, links: runtime.links }, smoke,
      image: JSON.parse(await run("docker", ["image", "inspect", final]))[0].Id };
    await writeFile(path.join(artifact, "manifest.json"), JSON.stringify(manifest, null, 2));
    await verifyArtifact({ artifact, cliRoot });
    const upload = await inspectUpload({ artifact, cliRoot });
    await writeFile(path.join(root, "evidence.json"), JSON.stringify({ sourceCheck, upload }, null, 2));
    return { artifact, manifest: path.join(artifact, "manifest.json"), image: final, upload };
  } catch (error) {
    await writeFile(path.join(root, "FAILED"), "Not deployable; no completed manifest is evidence of readiness.\n");
    throw error;
  } finally { await run("docker", ["image", "rm", built]).catch(() => {}); }
}

export async function inspectUpload({ artifact, cliRoot }) {
  await verifyArtifact({ artifact, cliRoot });
  const { default: createArchive } = await import(pathToFileURL(path.join(cliRoot, "lib/utils/create-archive.js")).href);
  const temporary = await mkdtemp(path.join(os.tmpdir(), "bahamberim-upload-"));
  try {
    const archive = path.join(temporary, "upload.tar.gz");
    await createArchive(archive, artifact, "docker");
    const result = await inventory(archive, cliRoot);
    // CLI reads liara.json locally and excludes it from the uploaded archive.
    if (JSON.stringify(result.files.map((v) => v.file).sort()) !== JSON.stringify(["Dockerfile", "manifest.json", "runtime.tar"])) throw Error("Unexpected wrapper upload inventory");
    return { bytes: (await stat(archive)).size, contentSha256: result.contentSha256, files: result.files };
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

export const runtimeSmokeScript = `const fs=require('fs');if(process.getuid()!==1000)process.exit(1);fs.accessSync('/app/.next/cache',fs.constants.W_OK);Promise.all(['/api/health','/','/_next/image?url=%2Fwelcome.webp&w=640&q=75'].map(async p=>{const r=await fetch('http://localhost:3000'+p);if(!r.ok)throw Error('smoke');if(p==='/api/health'&&!(await r.json()).ok)throw Error('health')})).catch(()=>process.exit(1))`;

export async function smokeArtifact({ image, root, repo }) {
  const project = `artifact-${randomUUID()}`;
  // Reuse the staging stack's database and healthcheck, replacing only app image.
  const compose = path.join(root, "smoke.json");
  await writeFile(compose, JSON.stringify({ services: { app: { image, build: null, restart: "no", ports: [], environment: { DATABASE_URL: "postgres://bahamberim:artifact-local-only@db:5432/bahamberim", APP_URL: "http://localhost:3000", AUTH_SECRET: "artifact-local-only-auth-fixture", CRON_SECRET: "artifact-local-only-cron-fixture", MAIL_MODE: "mock" } } } }));
  const args = ["compose", "--project-name", project, "--env-file", path.join(root, "compose.env"), "-f", path.join(repo, "docker-compose.yml"), "-f", compose];
  await writeFile(path.join(root, "compose.env"), "DB_PASSWORD=artifact-local-only\nDOMAIN=localhost\nAUTH_SECRET=artifact-local-only-auth-fixture\nCRON_SECRET=artifact-local-only-cron-fixture\n");
  const composeRun = (command) => run("docker", [...args, ...command], { env: toolEnvironment(), diagnosticFile: path.join(root, `smoke-${command[0]}.log`) });
  try {
    await composeRun(["config", "--quiet"]);
    await composeRun(["up", "-d", "--no-build", "--wait", "--wait-timeout", "120", "app"]);
    await composeRun(["exec", "-T", "app", "node", "-e", runtimeSmokeScript]);    const logs = await composeRun(["logs", "app"]);
    if (/EACCES|permission denied/i.test(logs)) throw Error("Runtime emitted a permissions error");
    return { passed: true, uid: 1000, runtimeIdentical: true, postgres: "fresh staging database", cacheWritable: true, health: true, welcome: true, imageOptimization: true, realServices: false };
  } finally { await composeRun(["down", "-v", "--remove-orphans"]); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [configFile, outputParent] = process.argv.slice(2);
    if (!configFile) throw Error("Usage: node runtime-artifact.mjs <public-build.json> [output-parent]");
    console.log(JSON.stringify(await prepareArtifact({ publicConfig: await json(configFile), outputParent }), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
