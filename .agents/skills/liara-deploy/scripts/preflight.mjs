// Local-only release checks. Never reads Liara credentials or changes the release source.
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdtemp, mkdir, readFile, readdir, realpath, rm, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const fallbackCli = "E:/Python Projects/persian_cryptogram/.release-tools/liara/node_modules/@liara/cli";
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const readJson = async (file) => JSON.parse((await readFile(file, "utf8")).replace(/^\uFEFF/, ""));

export function findCliRoot(source, explicit) {
  if (explicit || process.env.LIARA_CLI_ROOT) return path.resolve(explicit || process.env.LIARA_CLI_ROOT);
  try { return path.dirname(createRequire(path.join(source, "package.json")).resolve("@liara/cli/package.json")); }
  catch { if (existsSync(fallbackCli)) return fallbackCli; }
  throw Error("Liara CLI package not found. Pass --cli-root pointing to the installed @liara/cli directory.");
}

export function isArtifact(file) {
  const parts = file.split("/");
  const excluded = new Set([".git", ".aws", ".ssh", ".claude", ".codex", "node_modules", ".data", ".scratch", "tmp", "output", "backups", "coverage", "test-results", "playwright-report", ".playwright-mcp", "qa-shots", "design-work"]);
  return parts.some((part) => excluded.has(part) || part === ".next" || part.startsWith(".next-") ||
    (/^\.env(?:\.|$)/.test(part) && part !== ".env.example") ||
    (part.startsWith("deploy.env") && part !== "deploy.env.example") || [".liara-auth.json", ".npmrc", ".netrc", ".pypirc"].includes(part)) ||
    /\.(?:log|tsbuildinfo|sqlite|sqlite3|dump)(?:\.(?:gz|tar))*$/i.test(file) ||
    /^docs\/(?:icon-options|research)\//.test(file);
}

async function sourceFiles(source, folder) {
  const result = [];
  for (const entry of await readdir(path.join(source, folder), { withFileTypes: true })) {
    const relative = `${folder}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await sourceFiles(source, relative));
    else if (entry.isFile() && !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(relative) && !relative.startsWith("public/maplibre/")) result.push(relative);
    else if (entry.isSymbolicLink()) throw Error(`Review source link before packaging: ${relative}`);
  }
  return result;
}

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    let output = "";
    const child = spawn(command, args, { ...options, shell: false, stdio: ["ignore", "pipe", "pipe"], timeout: 120000 });
    const collect = (chunk) => { output += chunk.toString(); if (output.length > 20000) output = output.slice(0, 10000) + output.slice(-5000); };
    child.stdout.on("data", collect); child.stderr.on("data", collect);
    child.on("error", reject); child.on("close", (code, signal) => resolve({ code, signal, output }));
  });
}

async function linuxLockCheck(source, temporary, npmVersion) {
  if (!/^\d+\.\d+\.\d+$/.test(npmVersion || "")) throw Error("Pass the builder's exact npm version, for example --npm-version 11.19.1.");
  const candidates = [
    process.env.npm_execpath && path.join(path.dirname(process.env.npm_execpath), "npx-cli.js"),
    path.join(path.dirname(process.execPath), "node_modules/npm/bin/npx-cli.js"),
    path.resolve(path.dirname(process.execPath), "../lib/node_modules/npm/bin/npx-cli.js"),
    "/usr/share/nodejs/npm/bin/npx-cli.js",
  ].filter(Boolean);
  const npxCli = candidates.find((candidate) => existsSync(candidate));
  if (!npxCli) throw Error("Cannot locate npx-cli.js beside Node/npm. Run the documented Linux dry run manually.");
  const cwd = path.join(temporary, "linux-lock"); await mkdir(cwd);
  for (const file of ["package.json", "package-lock.json"]) await copyFile(path.join(source, file), path.join(cwd, file));
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/DATABASE_URL|SECRET|^SMTP_|^NESHAN_|^VAPID_/.test(key)) delete env[key];
  const result = await run(process.execPath, [npxCli, "--yes", `--package=npm@${npmVersion}`, "npm", "ci", "--dry-run", "--ignore-scripts", "--os=linux", "--cpu=x64", "--libc=glibc", "--no-audit", "--no-fund"], { cwd, env });
  const errors = result.output.split(/\r?\n/).filter((line) => /npm error|Missing:|Invalid:|ENOTFOUND|EAI_AGAIN/i.test(line)).slice(0, 12);
  return { npmVersion, target: "linux-x64-glibc", passed: result.code === 0 && !result.signal, detail: result.code === 0 ? undefined : errors.join("\n") || `npm check failed (${result.signal || result.code})` };
}

export async function preflight({ source = ".", cliRoot, npmVersion, archiveOnly = false, maxMiB = 5, listFiles = false } = {}) {
  source = await realpath(source);
  if (!archiveOnly && !/^\d+\.\d+\.\d+$/.test(npmVersion || "")) throw Error("Specify --npm-version, or use --archive-only for an offline archive inspection.");
  if (!Number.isFinite(maxMiB) || maxMiB <= 0) throw Error("--max-mib must be a positive number.");
  const config = await readJson(path.join(source, "liara.json"));
  if (config.app !== "baham-berim" || config.platform !== "docker" || config.port !== 3000) throw Error("Unexpected deployment target in liara.json.");
  const cli = findCliRoot(source, cliRoot);
  const { default: createArchive } = await import(pathToFileURL(path.join(cli, "lib/utils/create-archive.js")).href);
  const { t: listArchive } = createRequire(path.join(cli, "package.json"))("tar");
  const required = ["Dockerfile", "package.json", "package-lock.json", "next.config.ts", "scripts/copy-maplibre-worker.mjs", "drizzle/meta/_journal.json",
    ...await sourceFiles(source, "src"), ...await sourceFiles(source, "public")];
  const journal = await readJson(path.join(source, "drizzle/meta/_journal.json"));
  for (const entry of journal.entries) {
    if (!/^[\w-]+$/.test(entry.tag)) throw Error("Invalid migration tag.");
    required.push(`drizzle/${entry.tag}.sql`);
  }
  const temporary = await mkdtemp(path.join(os.tmpdir(), "bahamberim-preflight-"));
  try {
    const archivePath = path.join(temporary, "source.tar.gz");
    await createArchive(archivePath, source, "docker");
    const files = []; const issues = [];
    await listArchive({ file: archivePath, onReadEntry(entry) {
      const file = entry.path.replaceAll("\\", "/").replace(/^\.\//, "");
      if (/^(?:\/|[A-Za-z]:)/.test(file) || file.split("/").includes("..")) issues.push(`Unsafe archive path: ${file}`);
      if (entry.type === "Directory") return;
      if (entry.type !== "File") { issues.push(`Review archive link/special entry: ${file}`); return; }
      if (isArtifact(file)) issues.push(`Excluded material reached upload: ${file}`);
      const hash = createHash("sha256");
      entry.on("data", (chunk) => hash.update(chunk));
      entry.on("end", () => files.push({ file, bytes: entry.size, sha256: hash.digest("hex") }));
    } });
    files.sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0);
    const included = new Set(files.map((entry) => entry.file));
    for (const file of required) if (!included.has(file)) issues.push(`Required runtime file missing from upload: ${file}`);
    const bytes = (await stat(archivePath)).size;
    if (bytes > maxMiB * 1024 * 1024) issues.push(`Archive exceeds the ${maxMiB} MiB project review budget. Inspect largest files before raising it.`);
    const packageLockSha256 = sha256(await readFile(path.join(source, "package-lock.json")));
    const linuxLock = archiveOnly || issues.length ? { passed: false, skipped: true } : await linuxLockCheck(source, temporary, npmVersion);
    if (!archiveOnly && !issues.length && !linuxLock.passed) issues.push("Builder-version Linux lockfile validation failed.");
    return { ok: issues.length === 0, readyForUpload: issues.length === 0 && linuxLock.passed, source,
      archive: { bytes, fileCount: files.length, contentSha256: sha256(JSON.stringify(files)), largestFiles: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 8).map(({ file, bytes }) => ({ file, bytes })), files: listFiles ? files.map(({ file }) => file) : undefined },
      packageLockSha256, linuxLock, issueCount: issues.length, issues: issues.slice(0, 12) };
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = {};
    for (let i = 2; i < process.argv.length; i++) {
      const flag = process.argv[i];
      if (flag === "--archive-only") options.archiveOnly = true;
      else if (flag === "--list-files") options.listFiles = true;
      else if (["--source", "--cli-root", "--npm-version", "--max-mib"].includes(flag)) {
        const value = process.argv[++i]; if (!value || value.startsWith("--")) throw Error(`Missing value for ${flag}`);
        options[{ "--source": "source", "--cli-root": "cliRoot", "--npm-version": "npmVersion", "--max-mib": "maxMiB" }[flag]] = flag === "--max-mib" ? Number(value) : value;
      } else throw Error(`Unknown option: ${flag}`);
    }
    const result = await preflight(options); console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) { console.error(JSON.stringify({ ok: false, error: error.message })); process.exitCode = 1; }
}
