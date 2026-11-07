import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Deliberately a subset: two-level maps, string scalars and comments. No YAML
// collections, aliases, tags, multiline scalars, duplicate keys or implicit types.
export function parseControlYaml(text) {
  const result = {};
  let section;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const fail = () => { throw new Error(`line ${index + 1}: expected a two-level map of scalar values`); };
    if (/^\s*(#.*)?$/.test(raw)) continue;
    const top = raw.match(/^([a-z][a-z0-9_:-]*):\s*(?:#.*)?$/);
    if (top) {
      section = top[1];
      if (Object.hasOwn(result, section)) fail();
      result[section] = {};
      continue;
    }
    const child = raw.match(/^  ([a-z][a-z0-9_]*): +(.+)$/);
    if (!section || !child || Object.hasOwn(result[section], child[1])) fail();
    const scalar = child[2].match(/^(?:"([^"\\]*)"|'((?:[^']|'')*)'|([^\s[\]{},&*!|>'"%@`#][^\r\n]*?))\s*(?:\s+#.*)?$/);
    if (!scalar) fail();
    const value = scalar[1] ?? scalar[2]?.replace(/''/g, "'") ?? scalar[3].trim();
    if (scalar[3] !== undefined && (/:\s|[\[\]{},]|^(?:- |\?|---$|\.\.\.$)/.test(value))) fail();
    result[section][child[1]] = value;
  }
  if (!Object.keys(result).length || Object.values(result).some((v) => !Object.keys(v).length)) throw new Error("expected nonempty two-level maps");
  return result;
}

export const invalidControl = (reason) => ({ mode: `INVALID (${reason})`, invalid: true, reason, policy: null, routing: {} });

export function readControlPlane(labels = [], directory = new URL("../control-plane/", import.meta.url)) {
  const modes = labels.filter((l) => l.startsWith("mode:")).map((l) => l.slice(5));
  try {
    if (modes.length > 1) throw new Error("multiple mode labels");
    let present;
    try {
      if (!statSync(directory).isDirectory()) throw new Error("control-plane is not a directory");
      present = true;
    }
    catch (error) { if (error.code !== "ENOENT") throw error; present = false; }
    if (!present) {
      if (modes.length) throw new Error(`mode:${modes[0]} without control-plane folder`);
      return { mode: "normal (no label)", invalid: false, policy: null, routing: {} };
    }
    const read = (name) => {
      try { return parseControlYaml(readFileSync(directory instanceof URL ? new URL(name, directory) : join(directory, name), "utf8")); }
      catch (error) { throw new Error(`${name}: ${error.message}`); }
    };
    const definitions = read("modes.yml");
    const routing = read("routing.yml");
    const validateKeys = (name, values, keys) => {
      for (const key of Object.keys(values)) if (!keys.includes(key)) throw new Error(`${name}: unknown key ${key}`);
      for (const key of keys) if (!Object.hasOwn(values, key) || !values[key]) throw new Error(`${name}: missing ${key}`);
    };
    for (const [name, policy] of Object.entries(definitions)) {
      if (!["normal", "freeze"].includes(name)) throw new Error(`unknown mode definition ${name}`);
      validateKeys(name, policy, ["pull", "merge", "deploy", "monitoring", "enter", "leave"]);
      for (const [key, allowed] of Object.entries({ pull: ["all", "none"], merge: ["all", "low-risk", "none"], deploy: ["owner", "none"] })) {
        if (!allowed.includes(policy[key])) throw new Error(`${name}: invalid ${key} ${policy[key]}`);
      }
    }
    for (const [area, route] of Object.entries(routing)) {
      if (!/^area:[a-z0-9-]+$/.test(area)) throw new Error(`routing: expected area label, got ${area}`);
      validateKeys(area, route, ["owner_role", "agent_label", "review_model"]);
    }
    const name = modes[0] ?? "normal";
    if (!Object.hasOwn(definitions, name)) throw new Error(`unknown mode ${name}`);
    return { mode: modes.length ? name : "normal (no label)", name, invalid: false, policy: definitions[name], routing };
  } catch (error) {
    return invalidControl(error.message);
  }
}

export function controlReason(control, action, risky = []) {
  if (control.invalid) return control.mode;
  if (control.policy?.[action] === "none" || (action === "merge" && control.policy?.merge === "low-risk" && risky.length)) return `mode ${control.name}`;
  return null;
}

export function controlDeploy(deploy, control) {
  const reason = controlReason(control, "deploy");
  return reason ? { ...deploy, verdict: "nothing to deploy", blockedReason: reason } : deploy;
}
