// Resumable orchestration. Adapters own service protocols; state contains no env values.
import { createHash, randomUUID } from "node:crypto";
import { open, readFile, rename, unlink, link } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

export async function saveState(directory, state) {
  return savePrivateJson(directory, "operation.json", state);
}

export async function savePrivateJson(directory, name, value) {
  if (!/^[a-z][a-z0-9-]*\.json$/.test(name)) throw Error("Private JSON filename required");
  const target = path.join(directory, name);
  const temporary = `${target}.${randomUUID()}.tmp`;
  const file = await open(temporary, "wx", 0o600);
  try { await file.writeFile(JSON.stringify(value)); await file.sync(); }
  finally { await file.close(); }
  await rename(temporary, target);
}

export async function withOperation(directory, action) {
  // Never steal a stale lock by age: an upload can outlive its initiating process.
  const lockPath = path.join(directory, "operation.lock");
  const lock = await acquireLock(lockPath);
  try {
    let state;
    try { state = JSON.parse(await readFile(path.join(directory, "operation.json"), "utf8")); }
    catch (error) { if (error.code !== "ENOENT") throw Error("Unreadable operation state; reconciliation required"); }
    return await action(state, (next) => saveState(directory, next));
  } finally { await lock.close(); await unlink(lockPath); }
}

export function mergeEnvironment(latest, changes) {
  if (!latest || typeof latest !== "object" || Array.isArray(latest) || !changes || typeof changes !== "object" || Array.isArray(changes)) throw Error("Invalid environment input");
  for (const [name, value] of Object.entries({ ...latest, ...changes })) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || typeof value !== "string") throw Error("Invalid environment entry");
  }
  return { ...latest, ...changes };
}

const failureStates = new Set(["FAILED", "CANCELED", "UNHEALTHY", "TIMEDOUT"]);
const phases = ["prepare", "prepared", "upload-intent", "uploaded", "release-intent", "observing", "deployment-failed", "verify", "record", "complete"];
export function validateState(state) {
  const hex = (value, size) => typeof value === "string" && new RegExp(`^[a-f0-9]{${size}}$`).test(value);
  if (!state || state.version !== 1 || !phases.includes(state.phase) || typeof state.id !== "string" ||
      typeof state.app !== "string" || !hex(state.configuration, 64) || !hex(state.frozenSha, 40) ||
      !state.durations || Object.values(state.durations).some((value) => !Number.isFinite(value) || value < 0)) throw Error("Invalid operation state");
  if (state.phase !== "prepare" && (state.artifact?.sourceSha !== state.frozenSha || !hex(state.artifact?.runtimeSha256, 64))) throw Error("Missing artifact identity");
  if (phases.indexOf(state.phase) >= phases.indexOf("uploaded") && typeof state.source !== "string") throw Error("Missing upload identity");
  if (phases.indexOf(state.phase) >= phases.indexOf("observing") &&
      (!/^[\w-]{1,80}$/.test(state.release?.id || "") || !/^v[1-9][0-9]*$/.test(state.release?.tag || ""))) throw Error("Missing release identity");
  return state;
}

export async function resumeRelease({ state, save, services, input, report = () => {} }) {
  if (state) validateState(state);
  const configuration = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const stage = async (name, action) => {
    const start = performance.now();
    try { return await action(); }
    finally {
      state.durations[name] = (state.durations[name] || 0) + Math.round(performance.now() - start);
      await save(state);
    }
  };
  if (!state) {
    state = { version: 1, id: randomUUID(), app: input.app, configuration, frozenSha: await services.freeze(), phase: "prepare", durations: {} };
    await save(state);
  }
  if (state.version !== 1 || state.app !== input.app || state.configuration !== configuration) throw Error("Operation identity mismatch");
  if (state.phase === "complete") return { status: "complete", state };
  if (state.phase === "prepare") {
    state.artifact = await stage("prepare", () => services.prepare(state.frozenSha));
    if (state.artifact.sourceSha !== state.frozenSha) throw Error("Frozen source changed; refusing upload");
    state.phase = "prepared"; await save(state);
  }
  if (state.phase === "prepared") {
    await services.validate(state.artifact);
    if (services.authorizeDeployment && !await services.authorizeDeployment(state)) return { status: "deployment-authorization-required", state };
    // The adapter must compare-and-swap or refuse updates when the service has no CAS.
    const latest = await services.readEnvironment();
    const merged = mergeEnvironment(latest, input.changes || {});
    await services.configure({ latest, merged });
    state.phase = "upload-intent"; await save(state);
    try {
      state.source = await stage("upload", () => services.upload(state.artifact));
      state.phase = "uploaded"; await save(state);
    } catch { return { status: "upload-uncertain", state }; }
  }
  if (state.phase === "upload-intent") {
    // No source lookup/idempotency API is promised by Liara. Unknown means stop.
    const source = await services.reconcileUpload(state);
    if (!source) return { status: "upload-uncertain", state };
    state.source = source; state.phase = "uploaded"; await save(state);
  }
  if (state.phase === "uploaded") {
    if (services.authorizeDeployment && !await services.authorizeDeployment(state)) return { status: "deployment-authorization-required", state };
    // A known configuration conflict is a safe refusal, not an uncertain POST.
    // Reuse the accepted upload only if the original baseline passes again.
    // A new baseline changes operation identity and requires a new upload.
    await services.validateDeployment();
    state.phase = "release-intent"; await save(state);
    try {
      state.release = await stage("create", () => services.createRelease(state));
      state.phase = "observing"; await save(state);
    } catch { return { status: "release-uncertain", state }; }
  }
  if (state.phase === "release-intent") {
    const release = await services.reconcileRelease(state);
    if (!release) return { status: "release-uncertain", state };
    state.release = release; state.phase = "observing"; await save(state);
  }
  if (state.phase === "observing") {
    const observed = await stage("observe", () => services.observe(state.release));
    if (failureStates.has(observed.state)) {
      state.phase = "deployment-failed"; await save(state);
      return { status: state.phase, state };
    }
    if (observed.state !== "READY") return { status: "deployment-pending", state };
    state.phase = "verify"; await save(state);
  }
  if (state.phase === "deployment-failed") return { status: state.phase, state };
  if (state.phase === "verify") {
    if (services.authorizeVerification && !await services.authorizeVerification(state)) return { status: "release-confirmation-required", state };
    if (services.captureBaseline) {
      try { await stage("capture-baseline", () => services.captureBaseline(state)); }
      catch { return { status: "baseline-capture-failed", state }; }
    }
    let verified;
    try { verified = await stage("verify", () => services.verify(state)); }
    catch { return { status: "verification-failed", state }; }
    if (!verified.passed) return { status: "verification-failed", state };
    state.phase = "record"; await save(state);
  }
  if (state.phase === "record") {
    // Repeat this idempotent notice on resumed closeout; a crash may precede delivery.
    await report({ status: "live-verified", closeout: "pending", release: state.release });
    try { await stage("record", () => services.record(state)); }
    catch { return { status: "closeout-incomplete", state }; }
    state.phase = "complete"; await save(state);
  }
  return { status: state.phase, state };
}

export async function recordRelease(state, github) {
  const tag = `deploy-${state.release.tag}`;
  const sha = state.artifact.sourceSha;
  const assertTag = async (required) => {
    const actual = await github.resolveTag(tag);
    if ((required && !actual) || (actual && actual !== sha)) throw Error("Immutable deploy tag mismatch");
  };
  await assertTag(false);
  if (await github.exists(tag)) await github.update(tag, state);
  else await github.create(tag, sha, state);
  await assertTag(true);
  const record = await github.read(tag);
  if (record.tagName !== tag || record.targetCommitish !== sha) throw Error("Release record readback mismatch");
}

// Explicit crash recovery only, serialized independently of normal acquisition.
// Upload is in-process HTTP; dead same-host owner cannot still be uploading.
export async function recoverLock(directory, expectedNonce) {
  const recoveryPath = path.join(directory, "recovery.lock");
  const recovery = await acquireLock(recoveryPath);
  try {
    const lockPath = path.join(directory, "operation.lock");
    const owner = JSON.parse(await readFile(lockPath, "utf8"));
    if (owner.host !== os.hostname() || owner.nonce !== expectedNonce || !expectedNonce || !Number.isSafeInteger(owner.pid) || owner.pid <= 0) throw Error("Lock ownership not proven");
    try { process.kill(owner.pid, 0); throw Error("Owner still alive"); }
    catch (error) { if (error.code !== "ESRCH") throw error; }
    await unlink(lockPath);
  } finally { await recovery.close(); await unlink(recoveryPath); }
}

export async function retryFailedRelease(state, save, services, addressed) {
  validateState(state);
  if (state.phase !== "deployment-failed" || !/^#[1-9][0-9]*$/.test(addressed || "")) throw Error("Retry requires confirmed failure and addressed-cause issue reference");
  const observed = await services.observe(state.release);
  if (!failureStates.has(observed.state)) throw Error("Server failure not confirmed");
  const next = { ...state, id: randomUUID(), phase: "uploaded",
    attempts: [...(state.attempts || []), { id: state.id, release: state.release, durations: state.durations, addressed }], durations: {} };
  delete next.release;
  await save(next);
  return next;
}

async function acquireLock(target) {
  // Publish a fully initialized owner atomically: no empty/unrecoverable lock window.
  const temporary = `${target}.${randomUUID()}.tmp`;
  const handle = await open(temporary, "wx", 0o600);
  try {
    await handle.writeFile(JSON.stringify({ pid: process.pid, host: os.hostname(), nonce: randomUUID() }));
    await handle.sync();
    await link(temporary, target);
    return handle;
  } catch (error) { await handle.close(); throw error; }
  finally { await unlink(temporary); }
}
