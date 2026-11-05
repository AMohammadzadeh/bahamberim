// Staging-only entry point until the #116 real-service acceptance gate is met.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import { chmod, mkdir, readFile, realpath } from "node:fs/promises";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { prepareArtifact, verifyArtifact, inspectUpload } from "./runtime-artifact.mjs";
import { findCliRoot } from "./preflight.mjs";
import { resumeRelease, withOperation, retryFailedRelease, recoverLock } from "./release-operation.mjs";
import { githubRecord, productionRepository } from "./release-record.mjs";
import { liaraReleaseAdapter } from "./release-liara.mjs";
import { verifyRelease, identityFromArtifact, parseTarget } from "../../../../scripts/release-verifier/index.mjs";
import { browserProbe } from "../../../../scripts/release-verifier/browser.mjs";

const exec = promisify(execFile);
async function artifactBuildId(directory, cliRoot) {
  const { t } = createRequire(path.join(cliRoot, "package.json"))("tar");
  const identities = [];
  await t({ file: path.join(directory, "runtime.tar"), onReadEntry(entry) {
    if (entry.type !== "File" || entry.path.replace(/^\.\//, "") !== ".next/BUILD_ID") return;
    const chunks = [];
    entry.on("data", chunk => chunks.push(chunk));
    entry.on("end", () => identities.push(Buffer.concat(chunks).toString("utf8").trim()));
  } });
  if (identities.length !== 1 || !identities[0]) throw Error("Unique artifact BUILD_ID required");
  return identities[0];
}
// Shared by the command and contract tests; artifact validation always precedes probes.
export async function verifyDeployment({ state, cliRoot, verification, token, directory }, options = {}) {
  const manifest = await verifyArtifact({ artifact: state.artifact.directory, cliRoot });
  if (manifest.sourceSha !== state.artifact.sourceSha || manifest.runtime.sha256 !== state.artifact.runtimeSha256) throw Error("Artifact provenance changed");
  const buildId = await artifactBuildId(state.artifact.directory, cliRoot);
  const target = { ...verification, version: 1, environment: "staging", release: state.release.id, ...identityFromArtifact(manifest, buildId) };
  const evidence = await verifyRelease(target, { token, browserProbe, ...options });
  // Private report contains sanitized verifier results, never raw service responses.
  await import("node:fs/promises").then(fs => fs.writeFile(path.join(directory, "verification.json"), JSON.stringify(evidence), { mode: 0o600 }));
  return { passed: evidence.ok };
}

export async function privateDirectory(directory) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  if (process.platform === "win32") {
    const { stdout } = await exec("whoami", []);
    await exec("icacls", [directory, "/inheritance:r", "/grant:r", `${stdout.trim()}:(OI)(CI)F`]);
  } else await chmod(directory, 0o700);
}

export async function stagingServices({ repo, directory, publicConfig, app, projectId, cliRoot, verification, token, recordRepository, recordRepo, recordAuthorization, deploymentBaseline }) {
  if (app === "baham-berim" || !/^[a-z0-9-]+$/.test(app || "") || !/^[\w-]{1,80}$/.test(projectId || "")) throw Error("Explicit staging app and project identity required");
  cliRoot = findCliRoot(repo, cliRoot);
  const load = async (file) => (await import(pathToFileURL(path.join(cliRoot, "lib", file)).href)).default;
  const Base = await load("base.js");
  const client = new Base([], { userAgent: "bahamberim-release" });
  client.log = () => {}; client.debug = () => {};
  await client.setGotConfig({});
  // got retries are disabled even for POST: an ambiguous call is reconciled, never repeated.
  const http = client.got.extend({ retry: { limit: 0 } });
  const readProject = async () => {
    const project = (await http(`v1/projects/${app}`).json()).project;
    if (project?._id !== projectId) throw Error("Selected account/project identity mismatch");
    return project;
  };
  await readProject();
  const upload = await load("services/upload.js");
  const archive = await load("utils/create-archive.js");
  const releaseAdapter = liaraReleaseAdapter({ http, app, projectId, deploymentBaseline });
  return {
    ...releaseAdapter,
    freeze: async () => {
      const status = await exec("git", ["status", "--porcelain"], { cwd: repo });
      if (status.stdout.trim()) throw Error("Clean helper checkout required");
      return (await exec("git", ["rev-parse", "refs/heads/main^{commit}"], { cwd: repo })).stdout.trim();
    },
    prepare: async (sourceSha) => {
      const current = (await exec("git", ["rev-parse", "refs/heads/main^{commit}"], { cwd: repo })).stdout.trim();
      if (current !== sourceSha) throw Error("Main advanced before artifact preparation; retain frozen scope");
      const result = await prepareArtifact({ repo, outputParent: directory, publicConfig, cliRoot });
      const manifest = await verifyArtifact({ artifact: result.artifact, cliRoot });
      return { directory: result.artifact, sourceSha: manifest.sourceSha, runtimeSha256: manifest.runtime.sha256 };
    },
    validate: async (artifact) => {
      const manifest = await verifyArtifact({ artifact: artifact.directory, cliRoot });
      if (manifest.sourceSha !== artifact.sourceSha || manifest.runtime.sha256 !== artifact.runtimeSha256) throw Error("Artifact provenance changed");
      await inspectUpload({ artifact: artifact.directory, cliRoot });
      const buildId = await artifactBuildId(artifact.directory, cliRoot);
      parseTarget({ ...verification, version: 1, environment: "staging", release: "preflight", ...identityFromArtifact(manifest, buildId) });
      await releaseAdapter.validateDeployment();
    },
    readEnvironment: async () => Object.fromEntries((await readProject()).envs.map(({ key, value }) => [key, value])),
    configure: async ({ latest, merged }) => {
      if (JSON.stringify(latest) !== JSON.stringify(merged)) throw Error("Environment updates require atomic service support; refused");
      // Omit envs entirely from release creation, retaining the latest server environment.
    },
    upload: async (artifact) => {
      const source = path.join(directory, "upload.tar.gz");
      await archive(source, artifact.directory, "docker");
      const response = await upload(app, http, source).json();
      if (typeof response.sourceID !== "string") throw Error("Upload identity missing");
      return response.sourceID;
    },
    reconcileUpload: async () => null,
    verify: state => verifyDeployment({ state, cliRoot, verification, token, directory }),
    // Disabled by default; an explicit operation UUID and test clone authorize closeout.
    // No record adapter is executed during implementation/local contract tests.
    record: async state => {
      if (!recordRepository || recordRepository.toLowerCase() === productionRepository.toLowerCase() || !path.isAbsolute(recordRepo || "")) throw Error("Dedicated test record repository required");
      return githubRecord(state, { repo: recordRepo, directory, repository: recordRepository, authorization: recordAuthorization });
    },
  };
}

export async function main(args) {
  const [configuration] = args;
  if (args.length !== 1) throw Error("Usage: node release.mjs <private-operation-config.json>");
  const config = JSON.parse(await readFile(configuration, "utf8"));
  if (config.app === "baham-berim" || !/^[a-z0-9-]+$/.test(config.app || "")) throw Error("Only a separately provisioned staging app is permitted");
  if (config.stagingContractAcknowledged !== true) throw Error("Explicit staging contract acceptance required");
  if (!path.isAbsolute(config.directory || "") || !path.isAbsolute(config.repo || "")) throw Error("Absolute private directory and repository required");
  const repositoryPath = await realpath(config.repo);
  const assertOutside = candidate => {
    const relative = path.relative(repositoryPath, candidate);
    if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))) throw Error("Private operation files must stay outside checkout");
  };
  assertOutside(await realpath(configuration));
  // Resolve existing ancestors as well, so a symlink cannot put private progress in source.
  let ancestor = config.directory; const suffix = [];
  while (true) {
    try { ancestor = await realpath(ancestor); break; }
    catch (error) { if (error.code !== "ENOENT") throw error; suffix.unshift(path.basename(ancestor)); ancestor = path.dirname(ancestor); }
  }
  assertOutside(path.join(ancestor, ...suffix));
  if (Object.keys(config.changes || {}).length) throw Error("Environment changes refused: Liara CAS unavailable");
  if (config.recoverLockNonce) {
    await recoverLock(config.directory, config.recoverLockNonce);
    console.log("Operation lock recovered; invoke again without recovery option");
    return;
  }
  const services = await stagingServices(config);
  const result = await runOperation({ directory: config.directory, services,
    retryAddressed: config.retryAddressed,
    input: { app: config.app, projectId: config.projectId, publicConfig: config.publicConfig, verification: config.verification,
      // undefined is omitted from JSON, retaining hashes of legacy read-only resumes.
      deploymentBaseline: config.deploymentBaseline },
    report: value => console.log(JSON.stringify(value)) });
  console.log(JSON.stringify({ status: result.status, durations: result.state.durations }));
  if (result.status !== "complete") process.exitCode = 1;
}

// Library API permits deterministic failure injection without importing private credentials.
export async function runOperation({ directory, services, input, report, retryAddressed }) {
  await privateDirectory(directory);
  return withOperation(directory, async (state, save) => {
    if (retryAddressed) {
      const { createHash } = await import("node:crypto");
      if (state?.configuration !== createHash("sha256").update(JSON.stringify(input)).digest("hex")) throw Error("Operation identity mismatch");
      state = await retryFailedRelease(state, save, services, retryAddressed);
    }
    return resumeRelease({ state, save, services, input, report });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); }
  catch { console.error("Release command stopped; no raw service/CLI diagnostics are printed. See draft acceptance gates in references/resumable-releases.md."); process.exitCode = 1; }
}
