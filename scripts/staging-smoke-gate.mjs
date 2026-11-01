// Decides whether a PR must run the staging smoke, and which staging secrets it needs.
// Used by the staging-smoke job in .github/workflows/ci.yml; no dependencies.
//
//   node scripts/staging-smoke-gate.mjs areas  <changed files, one per line, on stdin>
//     prints the integration areas the change touches, one per line; nothing when none
//   node scripts/staging-smoke-gate.mjs secrets <areas, one per line, on stdin>
//     exits 1 and names every required secret that is empty in the environment
//
// The pure parts, areasOf() and missingSecrets(), are tested in scripts/staging-smoke-gate.test.mjs.

import { pathToFileURL } from "node:url";

// Which files talk to which service. A path matching no row needs no staging run.
export const AREAS = [
  ["search", /^(src\/lib\/search-provider\.ts|src\/lib\/core\/search\.ts|src\/lib\/core\/links\.ts|src\/components\/map\.tsx)$/],
  ["mail", /^src\/lib\/smtp\.ts$/],
  ["push", /^src\/lib\/push-sender\.ts$/],
  ["glitchtip", /^(src\/instrumentation(-client)?\.ts|src\/lib\/(sentry-options|scrub-event|report-unexpected)\.ts)$/],
  ["plausible", /^(src\/lib\/analytics\/|src\/app\/api\/e\/)/],
  ["stack", /^(scripts\/smoke\.mjs|scripts\/staging-smoke-gate\.mjs|src\/lib\/config\.ts|Dockerfile|docker-compose(\.staging)?\.yml|\.env\.staging\.example)$/],
];

// GitHub Actions secrets each area needs, and the .env.staging variable each one fills.
// Empty list: the smoke runs with the stack's defaults (mock mail, generated VAPID keys).
export const SECRETS = {
  search: [
    ["STAGING_NESHAN_API_KEY", "NESHAN_API_KEY"],
    ["STAGING_NESHAN_SEARCH_API_KEY", "NESHAN_SEARCH_API_KEY"],
    ["STAGING_NESHAN_MAP_KEY", "NEXT_PUBLIC_NESHAN_MAP_KEY"],
  ],
  mail: [],
  push: [],
  glitchtip: [["STAGING_SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN"]],
  plausible: [["STAGING_PLAUSIBLE_HOST", "PLAUSIBLE_HOST"]],
  stack: [],
};

export function areasOf(paths) {
  const hit = new Set();
  for (const path of paths) {
    const p = path.trim();
    if (!p || /\.test\.(ts|tsx|mjs)$/.test(p)) continue;
    for (const [area, re] of AREAS) if (re.test(p)) hit.add(area);
  }
  return [...hit];
}

export function missingSecrets(areas, env) {
  const missing = [];
  for (const area of areas) {
    for (const [secret, variable] of SECRETS[area] ?? []) {
      if (!(env[secret] ?? "").trim()) missing.push({ area, secret, variable });
    }
  }
  return missing;
}

/** .env.staging lines for CI from the secrets present in env. */
export function envFileLines(areas, env) {
  const lines = [];
  for (const area of areas) for (const [secret, variable] of SECRETS[area] ?? []) if (env[secret]) lines.push(`${variable}=${env[secret]}`);
  if (areas.includes("search") && env.STAGING_NESHAN_SEARCH_API_KEY) lines.push("NESHAN_SEARCH=1", "NEXT_PUBLIC_MAP_PROVIDER=neshan");
  return lines;
}

async function readStdin() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  const input = await readStdin();
  if (mode === "areas") {
    console.log(areasOf(input).join("\n"));
  } else if (mode === "secrets") {
    const missing = missingSecrets(input, process.env);
    for (const m of missing) console.error(`staging-smoke: secret ${m.secret} is not set; the ${m.area} change cannot be verified against the real service`);
    if (missing.length) process.exit(1);
    console.log(envFileLines(input, process.env).join("\n"));
  } else {
    console.error("usage: node scripts/staging-smoke-gate.mjs areas|secrets < list");
    process.exit(2);
  }
}
