// Private operator entry point; production authority is bound to a prepared operation.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { isDeepStrictEqual } from "node:util";
import { createRequire } from "node:module";
import { chmod, mkdir, readFile, realpath } from "node:fs/promises";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { prepareArtifact, verifyArtifact, inspectUpload } from "./runtime-artifact.mjs";
import { findCliRoot } from "./preflight.mjs";
import { resumeRelease, withOperation, retryFailedRelease, recoverLock, savePrivateJson } from "./release-operation.mjs";
import { githubRecord, productionRepository, assertRepositoryOrigin } from "./release-record.mjs";
import { liaraReleaseAdapter } from "./release-liara.mjs";
import { releasePolicy, operationInput } from "./release-policy.mjs";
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
export async function verifyDeployment({ state, cliRoot, verification, token, directory, environment = "staging", authorization }, options = {}) {
  const manifest = await verifyArtifact({ artifact: state.artifact.directory, cliRoot });
  if (manifest.sourceSha !== state.artifact.sourceSha || manifest.runtime.sha256 !== state.artifact.runtimeSha256) throw Error("Artifact provenance changed");
  const buildId = await artifactBuildId(state.artifact.directory, cliRoot);
  const target = { ...verification, version: 1, environment, release: state.release.id, ...identityFromArtifact(manifest, buildId) };
  const evidence = await verifyRelease(target, { token, authorization, browserProbe, ...options });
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

export async function releaseServices(config, policy = releasePolicy(config)) {
  const { repo, directory, publicConfig, app, projectId, verification, token, recordAuthorization, deploymentBaseline, configurationInitialization } = config;
  let { cliRoot } = config;
  const { environment, recordRepository, recordRepo } = policy;
  const helperRepo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
  if (environment === "production" && path.relative(await realpath(helperRepo), await realpath(repo))) throw Error("Run the production helper from its intended clean main checkout");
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
  const releaseAdapter = liaraReleaseAdapter({ http, app, projectId, deploymentBaseline, configurationInitialization });
  const intent = configurationInitialization ?? deploymentBaseline;
  return {
    ...releaseAdapter,
    freeze: async () => {
      const status = await exec("git", ["status", "--porcelain"], { cwd: repo });
      if (status.stdout.trim()) throw Error("Clean helper checkout required");
      const main = (await exec("git", ["rev-parse", "refs/heads/main^{commit}"], { cwd: repo })).stdout.trim();
      if (environment === "production" && (await exec("git", ["rev-parse", "HEAD"], { cwd: repo })).stdout.trim() !== main) throw Error("Production command must run from the intended main commit");
      if (environment === "production") {
        assertRepositoryOrigin((await exec("git", ["remote", "get-url", "origin"], { cwd: repo })).stdout.trim(), productionRepository);
        await exec("git", ["merge-base", "--is-ancestor", main, "refs/remotes/origin/main"], { cwd: repo });
      }
      return main;
    },
    prepare: async (sourceSha) => {
      const result = await prepareArtifact({ repo, outputParent: directory, publicConfig, cliRoot, sourceSha });
      const manifest = await verifyArtifact({ artifact: result.artifact, cliRoot });
      return { directory: result.artifact, sourceSha: manifest.sourceSha, runtimeSha256: manifest.runtime.sha256 };
    },
    validate: async (artifact) => {
      const manifest = await verifyArtifact({ artifact: artifact.directory, cliRoot });
      if (manifest.sourceSha !== artifact.sourceSha || manifest.runtime.sha256 !== artifact.runtimeSha256) throw Error("Artifact provenance changed");
      await inspectUpload({ artifact: artifact.directory, cliRoot });
      const buildId = await artifactBuildId(artifact.directory, cliRoot);
      // Pure target parsing only; production network/browser probes remain gated.
      parseTarget({ ...verification, version: 1, environment, release: "preflight", ...identityFromArtifact(manifest, buildId) }, environment === "production" ? "preflight" : undefined);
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
    ...(intent ? { captureBaseline: async state => {
      const baseline = await releaseAdapter.acceptedBaseline(state);
      await savePrivateJson(directory, "deployment-baseline.json", { ...baseline,
        operationId: state.id, sourceSha: state.frozenSha, configuration: state.configuration });
    } } : {}),
    verify: state => verifyDeployment({ state, cliRoot, verification, token, directory, environment,
      authorization: config.productionConfirmation?.releaseId }),
    // Recording is operation-scoped; the command additionally checks production confirmation.
    record: async state => {
      if (!recordRepository || !path.isAbsolute(recordRepo || "")) throw Error("Explicit record repository checkout required");
      if (intent) {
        // Resumed historical closeout uses the captured request; another later
        // rollout must not force new deployment/probing merely to finish a record.
        const accepted = JSON.parse(await readFile(path.join(directory, "deployment-baseline.json"), "utf8"));
        if (accepted.operationId !== state.id || accepted.configuration !== state.configuration || accepted.sourceSha !== state.frozenSha ||
            accepted.projectId !== projectId || accepted.acknowledgedRelease !== state.release.id || accepted.release?.id !== state.release.id ||
            accepted.release?.tag !== state.release.tag || accepted.release?.message !== state.release.marker ||
            accepted.settingsSource !== "accepted-create-request" || !isDeepStrictEqual(accepted.settings, intent.settings)) throw Error("Captured accepted baseline mismatch");
      }
      return githubRecord(state, { repo: recordRepo, directory, repository: recordRepository, authorization: recordAuthorization,
        configurationMode: policy.configurationMode, databasePlan: policy.databasePlan });
    },
  };
}

// Compatibility for existing staging-library callers. The command itself checks
// the explicit acknowledgement before constructing these services.
export async function stagingServices(config) {
  if (config.app === "baham-berim" || config.environment === "production") throw Error("Dedicated staging app required");
  return releaseServices({ ...config, environment: "staging", stagingContractAcknowledged: true });
}

export async function main(args, { createServices = releaseServices, write = console.log } = {}) {
  const inspection = args[0] === "inspect";
  const configuration = inspection ? args[1] : args[0];
  if (args.length !== (inspection ? 2 : 1)) throw Error("Usage: node release.mjs [inspect] <private-operation-config.json>");
  const config = JSON.parse(await readFile(configuration, "utf8"));
  if (inspection && (config.recoverLockNonce || config.retryAddressed)) throw Error("Inspection is read-only; recovery/retry options require a normal invocation");
  const policy = releasePolicy(config, { inspection });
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
    write("Operation lock recovered; invoke again without recovery option");
    return { status: "lock-recovered" };
  }
  const services = await createServices(config, policy);
  if (inspection) {
    await privateDirectory(config.directory);
    const anchor = await services.inspectCurrent();
    await savePrivateJson(config.directory, "current-release-anchor.json", anchor);
    const result = { status: "inspection-ready", projectId: config.projectId, release: { id: anchor.release.id, tag: anchor.release.tag } };
    write(JSON.stringify(result));
    return result;
  }
  const guarded = { ...services, authorizeDeployment: policy.authorizeDeployment, authorizeVerification: policy.authorizeVerification,
    record: async state => {
      if (policy.environment === "production" && (!await policy.authorizeVerification(state) || config.recordAuthorization !== state.id)) throw Error("Exact production release/record confirmation required");
      return services.record(state);
    } };
  const result = await runOperation({ directory: config.directory, services: guarded,
    retryAddressed: config.retryAddressed,
    input: operationInput(config), report: value => write(JSON.stringify(value)) });
  write(JSON.stringify({ status: result.status, operationId: result.state.id, sourceSha: result.state.frozenSha, configuration: result.state.configuration,
    release: result.state.release, durations: result.state.durations }));
  return result;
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
  try { const result = await main(process.argv.slice(2)); if (!["complete", "lock-recovered", "inspection-ready"].includes(result.status)) process.exitCode = 1; }
  catch { console.error("Release command stopped; raw service/CLI diagnostics are withheld. See references/resumable-releases.md."); process.exitCode = 1; }
}
