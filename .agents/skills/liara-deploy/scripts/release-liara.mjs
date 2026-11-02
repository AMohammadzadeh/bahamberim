// Protocols inspected in @liara/cli lib/commands/deploy.js and app/logs.js.
// No whole-set configuration write: the API has no demonstrated CAS contract.
export function liaraReleaseAdapter({ http, app }) {
  const marker = state => `bahamberim-operation:${state.id}`;
  const identity = release => {
    if (!/^[\w-]{1,80}$/.test(release?._id || "") || !/^v[1-9][0-9]*$/.test(release?.tag || "")) throw Error("Invalid Liara release identity");
    return { id: release._id, tag: release.tag };
  };
  const list = async () => {
    const response = await http(`v1/projects/${app}/releases`, { searchParams: { page: 1, count: 100 } }).json();
    if (!Array.isArray(response.releases)) throw Error("Invalid release listing");
    return response.releases;
  };
  const read = async id => (await http(`v1/releases/${id}`).json()).release;
  return {
    createRelease: async state => {
      // Missing properties are deliberately absent, never null/default/empty arrays.
      // Staging acceptance must establish server-side omission preservation.
      const response = await http.post(`v2/projects/${app}/releases`, {
        json: { sourceID: state.source, message: marker(state) },
      }).json();
      if (!/^[\w-]{1,80}$/.test(response.releaseID || "")) throw Error("Missing release ID");
      const release = await read(response.releaseID);
      if (release.message !== marker(state) || release.sourceID !== state.source) throw Error("Release provenance unavailable or mismatched");
      return identity(release);
    },
    reconcileRelease: async state => {
      const matches = (await list()).filter(r => r.message === marker(state));
      if (matches.length > 1) throw Error("Conflicting operation releases");
      if (!matches.length) return null; // delayed/limited listing is never permission to POST again
      const release = await read(identity(matches[0]).id);
      if (release.message !== marker(state) || release.sourceID !== state.source) throw Error("Release provenance unavailable or mismatched");
      return identity(release);
    },
    observe: async expected => {
      // Membership in the app-scoped listing prevents adopting another app's ID.
      const releases = await list();
      if (!releases.some(r => r._id === expected.id && r.tag === expected.tag)) throw Error("Release not in selected app");
      const release = await read(expected.id);
      if (release._id !== expected.id || release.tag !== expected.tag) throw Error("Release identity mismatch");
      return { state: release.state };
    },
  };
}
