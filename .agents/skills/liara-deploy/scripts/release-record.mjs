import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { recordRelease } from "./release-operation.mjs";

const exec = promisify(execFile);
export const productionRepository = "AMohammadzadeh/bahamberim";
export function assertRepositoryOrigin(remote, repository) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) ||
      ![`https://github.com/${repository}.git`, `https://github.com/${repository}`, `git@github.com:${repository}.git`].includes(remote)) throw Error("GitHub source/record repository mismatch");
}

export async function githubRecord(state, { repo, directory, repository = productionRepository, authorization, configurationMode = "preserve", databasePlan, execute = exec }) {
  if (authorization !== state.id) throw Error("Exact operation recording authorization required");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) throw Error("Invalid record repository");
  if (!/^[a-f0-9]{40}$/.test(state.artifact.sourceSha) || !/^v[1-9][0-9]*$/.test(state.release.tag)) throw Error("Invalid immutable release identity");
  const run = async (command, args) => (await execute(command, args, { cwd: repo, windowsHide: true })).stdout.trim();
  const remote = await run("git", ["remote", "get-url", "origin"]);
  assertRepositoryOrigin(remote, repository);
  const notes = path.join(directory, "release-notes.md");
  const configuration = configurationMode === "initialize"
    ? "owner-authorized settings initialized (args, disks, healthCheck, cron, platformConfig, build); environment retained"
    : "accepted deployment settings and latest environment retained";
  const database = databasePlan?.mode === "migrations"
    ? `owner-authorized migrations; completed backup ${databasePlan.backup.name}, ${databasePlan.backup.bytes} bytes at ${databasePlan.backup.completedAt}`
    : databasePlan ? "schema unchanged per operator release scope" : "isolated staging acceptance";
  const body = `Liara release: ${state.release.tag}, ID ${state.release.id}\nSource: main @ ${state.artifact.sourceSha}\nRuntime SHA256: ${state.artifact.runtimeSha256}\nVerification: reusable verifier passed; retained private operation evidence\nConfiguration: ${configuration}\nDatabase: ${database}\n`;
  await writeFile(notes, body, { mode: 0o600 });
  const view = async (tag) => {
    try { return JSON.parse(await run("gh", ["release", "view", tag, "--repo", repository, "--json", "tagName,targetCommitish,body"])); }
    catch (error) {
      // Authentication/network errors are never evidence that the record is absent.
      if (/release not found/i.test(error.stderr || "")) return null;
      throw Error("Cannot determine GitHub release state");
    }
  };
  return recordRelease(state, {
    resolveTag: async (tag) => {
      const output = await run("git", ["ls-remote", "--tags", "origin", `refs/tags/${tag}`, `refs/tags/${tag}^{}`]);
      const lines = output.split(/\r?\n/).filter(Boolean).map((line) => line.split(/\s+/));
      return (lines.find(([, ref]) => ref.endsWith("^{}")) || lines[0])?.[0] || null;
    },
    exists: async (tag) => Boolean(await view(tag)),
    create: (tag, sha) => run("gh", ["release", "create", tag, "--repo", repository, "--target", sha, "--title", `Deploy ${state.release.tag}`, "--notes-file", notes]),
    update: (tag) => run("gh", ["release", "edit", tag, "--repo", repository, "--notes-file", notes]),
    read: async (tag) => {
      const record = await view(tag);
      if (!record || record.body !== body) throw Error("Release notes readback mismatch");
      return record;
    },
  });
}
