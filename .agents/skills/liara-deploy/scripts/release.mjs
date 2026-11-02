// Staging-only entry point until the #116 real-service acceptance gate is met.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { chmod, mkdir, readFile } from "node:fs/promises";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { prepareArtifact, verifyArtifact, inspectUpload } from "./runtime-artifact.mjs";
import { findCliRoot } from "./preflight.mjs";
import { resumeRelease, withOperation } from "./release-operation.mjs";
import { githubRecord } from "./release-record.mjs";

const exec = promisify(execFile);
export async function privateDirectory(directory) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  if (process.platform === "win32") {
    const { stdout } = await exec("whoami", []);
    await exec("icacls", [directory, "/inheritance:r", "/grant:r", `${stdout.trim()}:(OI)(CI)F`]);
  } else await chmod(directory, 0o700);
}

export async function stagingServices({ repo, directory, publicConfig, app, cliRoot }) {
  cliRoot = findCliRoot(repo, cliRoot);
  const load = async (file) => (await import(pathToFileURL(path.join(cliRoot, "lib", file)).href)).default;
  const Base = await load("base.js");
  const client = new Base([], { userAgent: "bahamberim-release" });
  client.log = () => {}; client.debug = () => {};
  await client.setGotConfig({});
  // got retries are disabled even for POST: an ambiguous call is reconciled, never repeated.
  const http = client.got.extend({ retry: { limit: 0 } });
  const readProject = async () => (await http(`v1/projects/${app}`).json()).project;
  const upload = await load("services/upload.js");
  const archive = await load("utils/create-archive.js");
  return {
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
    // Configuration preservation and verifier integration must be proven before enabling this boundary.
    createRelease: async () => { throw Error("Staging release creation adapter acceptance pending"); },
    reconcileRelease: async () => null,
    observe: async (release) => {
      const result = (await http(`v1/releases/${release.id}`).json()).release;
      if (result._id !== release.id) throw Error("Release identity mismatch");
      return { state: result.state };
    },
    verify: async () => { throw Error("#115 integration pending"); },
    record: (state) => githubRecord(state, { repo, directory }),
  };
}

export async function main(args) {
  const [configuration] = args;
  if (args.length !== 1) throw Error("Usage: node release.mjs <private-operation-config.json>");
  const config = JSON.parse(await readFile(configuration, "utf8"));
  if (config.app === "baham-berim" || !/^[a-z0-9-]+$/.test(config.app || "")) throw Error("Only a separately provisioned staging app is permitted");
  // Fail before even preparing/uploading while real-service boundaries are incomplete.
  throw Error("Draft implementation: staging create/verify/record adapters are not yet accepted; no upload performed");
}

// Library API permits deterministic failure injection without importing private credentials.
export async function runOperation({ directory, services, input, report }) {
  await privateDirectory(directory);
  return withOperation(directory, (state, save) => resumeRelease({ state, save, services, input, report }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); }
  catch { console.error("Release command stopped; no raw service/CLI diagnostics are printed. See draft acceptance gates in references/resumable-releases.md."); process.exitCode = 1; }
}
