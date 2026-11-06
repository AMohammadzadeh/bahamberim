// Contracts: https://openapi.liara.ir/paas.yaml and real #126 acceptance responses.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

// Optional settings are absent from Liara readback. Adoption requires the complete
// original accepted request, privately retained and acknowledged for this release.
function deploymentSettings(baseline, projectId, initialize = false) {
  const object = value => value && typeof value === "object" && !Array.isArray(value);
  const strings = value => Array.isArray(value) && value.every(item => typeof item === "string");
  const settings = baseline?.settings, release = baseline?.release;
  if (baseline?.version !== 1 || baseline.projectId !== projectId ||
      baseline.settingsSource !== (initialize ? "authorized-initialization" : "accepted-create-request") || baseline.acknowledgedRelease !== release?.id ||
      !/^[\w-]{1,80}$/.test(release?.id || "") || !/^v[1-9][0-9]*$/.test(release?.tag || "") ||
      typeof release?.message !== "string" || !release.imageName || !Array.isArray(release.disks) || !object(settings) ||
      !isDeepStrictEqual(Object.keys(settings).sort(), ["args", "build", "cron", "disks", "healthCheck", "platformConfig"])) throw Error("Complete acknowledged deployment baseline required");
  if ((settings.args !== null && !strings(settings.args)) || !Array.isArray(settings.disks) ||
      (!initialize && !isDeepStrictEqual(settings.disks, release.disks)) || settings.cron !== null ||
      !isDeepStrictEqual(settings.platformConfig, {}) || !object(settings.build) ||
      Object.keys(settings.build).some(key => !["cache", "args", "dockerfile", "location"].includes(key)) ||
      settings.build.dockerfile !== "Dockerfile" || typeof settings.build.cache !== "boolean" || !object(settings.build.args) ||
      Object.values(settings.build.args).some(value => typeof value !== "string") ||
      (settings.build.location !== undefined && typeof settings.build.location !== "string")) throw Error("Unsupported deployment baseline settings");
  const health = settings.healthCheck;
  if (health !== null && (!object(health) || !strings(health.command) || !health.command.length ||
      Object.keys(health).some(key => !["command", "interval", "timeout", "retries", "startPeriod"].includes(key)) ||
      ["interval", "timeout", "retries", "startPeriod"].some(key => !Number.isSafeInteger(health[key]) || health[key] < 0))) throw Error("Invalid baseline health check");
  return structuredClone(baseline);
}

export function liaraReleaseAdapter({ http, app, projectId, deploymentBaseline, configurationInitialization }) {
  if (deploymentBaseline !== undefined && configurationInitialization !== undefined) throw Error("Choose preservation or explicit configuration initialization");
  const supplied = configurationInitialization !== undefined ? configurationInitialization : deploymentBaseline;
  const baseline = supplied === undefined ? null : deploymentSettings(supplied, projectId, configurationInitialization !== undefined);
  // Liara truncates messages to 50 characters (#126). Keep all 256 digest bits in
  // a 46-character marker binding the full operation UUID and uploaded source ID.
  // JSON framing/domain separation prevents ambiguous input concatenation.
  // This is request correlation; the serving artifact is verified independently.
  const marker = state => "b1:" + createHash("sha256")
    .update(JSON.stringify(["bahamberim-release-v1", state.id, state.source])).digest("base64url");
  const identity = (release, expectedMarker) => {
    if (!/^[\w-]{1,80}$/.test(release?._id || "") || !/^v[1-9][0-9]*$/.test(release?.tag || "")) throw Error("Invalid Liara release identity");
    if (release.message !== expectedMarker) throw Error("Release provenance unavailable or mismatched");
    return { id: release._id, tag: release.tag, marker: expectedMarker };
  };
  const project = async () => {
    const value = (await http(`v1/projects/${app}`).json()).project;
    if (!projectId || value?._id !== projectId) throw Error("Selected project identity mismatch");
    if (value.type !== "docker") throw Error("Selected app must use Docker and port 3000");
    return value;
  };
  const list = async () => {
    const response = await http(`v1/projects/${app}/releases`, { searchParams: { page: 1, count: 100 } }).json();
    if (!Array.isArray(response.releases)) throw Error("Invalid release listing");
    return response;
  };
  const currentState = async () => {
    await project();
    const listing = await list();
    const current = listing.releases.find(release => release._id === listing.currentRelease);
    if (current?.projectType !== "docker" || current.port !== 3000) throw Error("Selected release must use Docker and port 3000");
    return { listing, current };
  };
  const anchor = release => {
    if (!/^[\w-]{1,80}$/.test(release?._id || "") || !/^v[1-9][0-9]*$/.test(release?.tag || "") ||
        typeof release.message !== "string" || typeof release.imageName !== "string" || !release.imageName || !Array.isArray(release.disks)) throw Error("Complete release metadata required for a configuration anchor");
    return { id: release._id, tag: release.tag, message: release.message, imageName: release.imageName, disks: structuredClone(release.disks) };
  };
  const validateDeployment = async () => {
    const { listing, current } = await currentState();
    if (!baseline) throw Error("Configuration preservation unavailable; provide an accepted baseline or explicitly initialize settings");
    const prior = listing.releases.find(release => release._id === baseline.release.id);
    const matches = release => release?.projectType === "docker" && release.port === 3000 &&
      release.message === baseline.release.message && release.imageName === baseline.release.imageName &&
      isDeepStrictEqual(release.disks, baseline.release.disks);
    if (!matches(prior) || prior.tag !== baseline.release.tag || prior.state !== "READY" ||
        !matches(current) || current.state !== "READY" ||
        (current._id !== prior._id && current.type !== "ENV_UPDATE")) throw Error("Deployment baseline changed; refuse stale settings");
    if (listing.releases.some(release => !/^v[1-9][0-9]*$/.test(release.tag || "") ||
        !Number.isSafeInteger(Number(release.tag.slice(1))))) throw Error("Deployment baseline lineage changed; release order unavailable");
    const first = Number(prior.tag.slice(1)), last = Number(current.tag.slice(1));
    const between = listing.releases.filter(release => Number(release.tag.slice(1)) > first && Number(release.tag.slice(1)) <= last)
      .sort((a, b) => Number(a.tag.slice(1)) - Number(b.tag.slice(1)));
    if (last < first || between.length !== last - first || between.some((release, index) =>
      Number(release.tag.slice(1)) !== first + index + 1 || release.type !== "ENV_UPDATE" ||
      release.state !== "READY" || !matches(release))) throw Error("Deployment baseline lineage changed; refuse intervening or missing releases");
    // No atomic CAS is claimed. Recheck at the last read before the create POST.
    // Every release between baseline and current must prove environment-only lineage.
  };
  const matching = (state, releases) => {
    const expectedMarker = marker(state);
    const matches = releases.filter(release => release.message === expectedMarker);
    if (matches.length > 1) throw Error("Conflicting operation releases");
    return matches.length ? identity(matches[0], expectedMarker) : null;
  };
  return {
    inspectCurrent: async () => {
      const { current } = await currentState();
      if (current.state !== "READY") throw Error("A READY release is required for inspection");
      return { version: 1, projectId, release: anchor(current) };
    },
    validateDeployment,
    createRelease: async state => {
      await validateDeployment();
      const options = Object.fromEntries(Object.entries(baseline.settings).filter(([, value]) => value !== null));
      const response = await http.post(`v2/projects/${app}/releases`, { json: {
        ...structuredClone(options), sourceID: state.source, port: 3000, type: "docker", message: marker(state),
      } }).json();
      const release = matching(state, (await list()).releases);
      if (!release || release.id !== response.releaseID) throw Error("Created release identity unavailable");
      return release;
    },
    acceptedBaseline: async state => {
      if (!baseline) throw Error("A retained accepted request is required; legacy settings cannot be invented");
      const { listing, current } = await currentState();
      const expectedMarker = marker(state);
      const accepted = matching(state, listing.releases);
      if (!accepted || accepted.id !== state.release?.id || accepted.tag !== state.release?.tag ||
          state.release?.marker !== expectedMarker || current._id !== accepted.id || current.state !== "READY") throw Error("Accepted baseline requires the active READY operation release");
      return deploymentSettings({ version: 1, projectId, settingsSource: "accepted-create-request",
        acknowledgedRelease: accepted.id, release: anchor(current), settings: structuredClone(baseline.settings) }, projectId);
    },
    reconcileRelease: async state => {
      await project();
      // An absent/limited listing never authorizes another create POST.
      return matching(state, (await list()).releases);
    },
    observe: async expected => {
      await project();
      const listed = (await list()).releases.find(release => release._id === expected.id && release.tag === expected.tag);
      if (!listed) throw Error("Release not in selected app");
      if (!expected.marker) throw Error("Release provenance unavailable; legacy operation requires reconciliation");
      identity(listed, expected.marker);
      const release = (await http(`v1/releases/${expected.id}`).json()).release;
      if (release?._id !== expected.id || release.projectType !== "docker" || typeof release.state !== "string") throw Error("Release identity mismatch");
      return { state: release.state };
    },
  };
}
