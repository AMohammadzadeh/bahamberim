import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { AREAS, SECRETS, areasOf, envFileLines, missingSecrets } from "./staging-smoke-gate.mjs";

test("a change outside every integration file needs no staging run", () => {
  assert.deepEqual(areasOf(["src/components/list-header.tsx", "docs/ux-writing.md", "src/lib/smtp.test.ts"]), []);
});

test("each integration file maps to its service; the stack files always run", () => {
  assert.deepEqual(areasOf(["src/lib/search-provider.ts"]), ["search"]);
  assert.deepEqual(areasOf(["src/lib/smtp.ts", "src/lib/push-sender.ts"]), ["mail", "push"]);
  assert.deepEqual(areasOf(["src/instrumentation.ts", "src/lib/scrub-event.ts"]), ["glitchtip"]);
  assert.deepEqual(areasOf(["src/lib/analytics/events.ts"]), ["plausible"]);
  assert.deepEqual(areasOf(["scripts/smoke.mjs", "Dockerfile"]), ["stack", "deploy"]);
});

test("every risky path in the merge-pass section 2 table runs the stack", () => {
  const risky = [
    // migrations
    "drizzle/0001_x.sql",
    "drizzle/meta/_journal.json",
    "drizzle.config.ts",
    "src/lib/db/schema.ts",
    // auth
    "src/lib/core/auth.ts",
    "src/lib/core/credentials.ts",
    "src/lib/core/throttle.ts",
    "src/lib/session.ts",
    "src/app/actions/auth.ts",
    "src/app/actions/password-auth.ts",
    // mail budget
    "src/lib/smtp.ts",
    "src/lib/push-sender.ts",
    // core
    "src/lib/core/lists.ts",
    // deploy
    "liara.json",
    "Dockerfile",
    "Caddyfile",
    "docker-compose.yml",
    "docker-compose.staging.yml",
    "deploy.env.example",
    "src/proxy.ts",
    ".github/workflows/ci.yml",
    "docs/liara-deployment.md",
  ];
  for (const path of risky) assert.notDeepEqual(areasOf([path]), [], path);
});

test("test files next to risky paths do not run the stack on their own", () => {
  assert.deepEqual(areasOf(["src/lib/core/foo.test.ts"]), []);
  assert.deepEqual(areasOf(["src/lib/session.test.ts", "src/proxy.test.ts", "scripts/staging-smoke-gate.test.mjs"]), []);
});

test("every area has a secrets entry, even when it needs none", () => {
  for (const [area] of AREAS) assert.ok(Array.isArray(SECRETS[area]), area);
});

test("a missing secret is named with the area it blocks; present ones pass", () => {
  const missing = missingSecrets(["search", "glitchtip"], { STAGING_NESHAN_API_KEY: "k" });
  assert.deepEqual(
    missing.map((m) => m.secret),
    ["STAGING_NESHAN_SEARCH_API_KEY", "STAGING_NESHAN_MAP_KEY", "STAGING_SENTRY_DSN"],
  );
  assert.equal(missing[0].area, "search");
  assert.deepEqual(missingSecrets(["mail", "push", "stack"], {}), [], "mock mail and generated VAPID keys need no secret");
  assert.deepEqual(missingSecrets(["migrations", "auth", "core", "deploy"], {}), []);
  assert.deepEqual(missingSecrets(["glitchtip"], { STAGING_SENTRY_DSN: "https://x@y/1" }), []);
});

test("the env file carries the staging variables and turns Neshan search on", () => {
  const env = { STAGING_NESHAN_API_KEY: "a", STAGING_NESHAN_SEARCH_API_KEY: "b", STAGING_NESHAN_MAP_KEY: "c", STAGING_SENTRY_DSN: "d" };
  assert.deepEqual(envFileLines(["search", "glitchtip"], env), [
    "NESHAN_API_KEY=a",
    "NESHAN_SEARCH_API_KEY=b",
    "NEXT_PUBLIC_NESHAN_MAP_KEY=c",
    // docker-compose.yml maps SENTRY_DSN onto the image's NEXT_PUBLIC_SENTRY_DSN build argument
    "SENTRY_DSN=d",
    "NESHAN_SEARCH=1",
    "NEXT_PUBLIC_MAP_PROVIDER=neshan",
  ]);
  assert.deepEqual(envFileLines(["mail"], env), []);
});

// The CLI-to-workflow boundary: ci.yml tests `steps.areas.outputs.areas != ''`.
const gate = fileURLToPath(new URL("./staging-smoke-gate.mjs", import.meta.url));
const runAreas = (stdin) => spawnSync(process.execPath, [gate, "areas"], { input: stdin, encoding: "utf8" });

test("the areas CLI prints nothing at all, not even a newline, when no integration file changed", () => {
  const r = runAreas("README.md\n");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "");
});

test("the areas CLI prints one area per line with no trailing blank", () => {
  const r = runAreas("src/lib/smtp.ts\nsrc/lib/push-sender.ts\nREADME.md\n");
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "mail\npush\n");
});


test("public map-link import still runs Docker without unrelated Neshan search secrets", () => {
  const areas = areasOf(["src/lib/core/links.ts", "src/lib/core/google-map-place.ts"]);
  assert.deepEqual(areas, ["core"]);
  assert.deepEqual(missingSecrets(areas, {}), []);
  assert.deepEqual(areasOf(["src/lib/core/search.ts", "src/components/map.tsx"]), ["search", "core"]);
  assert.equal(missingSecrets(["search"], {}).length, 3, "real search/map changes must keep their key requirements");
});

test("BoxAPI receiver and smoke changes run staging without live credentials", () => {
  for (const path of ["src/app/api/webhooks/boxapi/route.ts", "src/app/api/webhooks/boxapi/trial.ts", "scripts/smoke-boxapi.mjs"]) {
    const areas = areasOf([path]);
    assert.deepEqual(areas, ["stack"], path);
    assert.deepEqual(missingSecrets(areas, {}), []);
  }
  assert.deepEqual(areasOf(["src/app/api/webhooks/boxapi/route.test.ts"]), []);
});
