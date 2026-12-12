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

// Which files talk to which service, plus every risky path in the merge-pass section 2 table
// (.agents/skills/merge-pass/SKILL.md, mirrored in .github/CODEOWNERS): those change what the image
// builds, boots or signs in with, so they run the stack too. A path matching no row needs no staging run.
// Test files (*.test.ts, *.test.tsx, *.test.mjs) never count on their own.
export const AREAS = [
  ["search", /^(src\/lib\/search-provider\.ts|src\/lib\/core\/search\.ts|src\/components\/map\.tsx)$/],
  ["mail", /^src\/lib\/smtp\.ts$/],
  ["push", /^src\/lib\/push-sender\.ts$/],
  ["glitchtip", /^(src\/instrumentation(-client)?\.ts|src\/lib\/(sentry-options|scrub-event|report-unexpected)\.ts)$/],
  ["plausible", /^(src\/lib\/analytics\/|src\/app\/api\/e\/)/],
  ["stack", /^(scripts\/(smoke|smoke-boxapi|staging-smoke-gate)\.mjs|src\/app\/api\/webhooks\/boxapi\/.+|src\/lib\/config\.ts|\.env\.staging\.example)$/],
  ["migrations", /^(drizzle\/|drizzle\.config\.ts$|src\/lib\/db\/schema\.ts$)/],
  ["auth", /^(src\/lib\/session\.ts|src\/app\/actions\/(auth|password-auth)\.ts)$/],
  ["core", /^src\/lib\/core\//],
  ["deploy", /^(liara\.json|Dockerfile|Caddyfile|docker-compose(\.staging)?\.yml|deploy\.env\.example|src\/proxy\.ts|docs\/liara-deployment\.md)$|^\.github\/workflows\//],
];

// GitHub Actions secrets each area needs, and the .env.staging variable each one fills.
// Empty list: the smoke runs with the stack's defaults (mock mail, generated VAPID keys).
// The variable is the one docker-compose.yml reads: SENTRY_DSN feeds the image's
// NEXT_PUBLIC_SENTRY_DSN build argument, so the DSN is emitted under that name.
export const SECRETS = {
  search: [
    ["STAGING_NESHAN_API_KEY", "NESHAN_API_KEY"],
    ["STAGING_NESHAN_SEARCH_API_KEY", "NESHAN_SEARCH_API_KEY"],
    ["STAGING_NESHAN_MAP_KEY", "NEXT_PUBLIC_NESHAN_MAP_KEY"],
  ],
  mail: [],
  push: [],
  glitchtip: [["STAGING_SENTRY_DSN", "SENTRY_DSN"]],
  plausible: [["STAGING_PLAUSIBLE_HOST", "PLAUSIBLE_HOST"]],
  stack: [],
  migrations: [],
  auth: [],
  core: [],
  deploy: [],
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
    // Nothing at all when no area matches, not even a newline: the workflow tests for an empty string.
    const areas = areasOf(input);
    if (areas.length) process.stdout.write(`${areas.join("\n")}\n`);
  } else if (mode === "secrets") {
    const missing = missingSecrets(input, process.env);
    for (const m of missing) console.error(`staging-smoke: secret ${m.secret} is not set; the ${m.area} change cannot run the staging smoke`);
    if (missing.length) process.exit(1);
    console.log(envFileLines(input, process.env).join("\n"));
  } else {
    console.error("usage: node scripts/staging-smoke-gate.mjs areas|secrets < list");
    process.exit(2);
  }
}
