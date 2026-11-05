// Contracts: https://openapi.liara.ir/paas.yaml and real #126 acceptance responses.
import { createHash } from "node:crypto";

export function liaraReleaseAdapter({ http, app, projectId }) {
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
    if (value.type !== "docker") throw Error("Existing staging app must use Docker and port 3000");
    return value;
  };
  const list = async () => {
    const response = await http(`v1/projects/${app}/releases`, { searchParams: { page: 1, count: 100 } }).json();
    if (!Array.isArray(response.releases)) throw Error("Invalid release listing");
    return response;
  };
  const validateDeployment = async () => {
    await project();
    const listing = await list();
    const current = listing.releases.find(release => release._id === listing.currentRelease);
    if (current?.projectType !== "docker" || current.port !== 3000) throw Error("Existing staging release must use Docker and port 3000");
    return { type: current.projectType, port: current.port };
  };
  const matching = (state, releases) => {
    const expectedMarker = marker(state);
    const matches = releases.filter(release => release.message === expectedMarker);
    if (matches.length > 1) throw Error("Conflicting operation releases");
    return matches.length ? identity(matches[0], expectedMarker) : null;
  };
  return {
    validateDeployment,
    createRelease: async state => {
      const deployment = await validateDeployment();
      const response = await http.post(`v2/projects/${app}/releases`, {
        // port/type are required by Liara. Preserve the validated active deployment;
        // envs/disks/args/cron/health/build remain absent, not defaults or snapshots.
        json: { sourceID: state.source, ...deployment, message: marker(state) },
      }).json();
      if (!/^[\w-]{1,80}$/.test(response.releaseID || "")) throw Error("Missing release ID");
      const release = matching(state, (await list()).releases);
      if (!release || release.id !== response.releaseID) throw Error("Release provenance unavailable or mismatched");
      return release;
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
