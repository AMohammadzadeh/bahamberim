import assert from "node:assert/strict";
import { test } from "node:test";
import { areasOf, envFileLines, missingSecrets } from "./staging-smoke-gate.mjs";

test("a change outside every integration file needs no staging run", () => {
  assert.deepEqual(areasOf(["src/components/list-header.tsx", "docs/ux-writing.md", "src/lib/smtp.test.ts"]), []);
});

test("each integration file maps to its service; the stack files always run", () => {
  assert.deepEqual(areasOf(["src/lib/search-provider.ts"]), ["search"]);
  assert.deepEqual(areasOf(["src/lib/smtp.ts", "src/lib/push-sender.ts"]), ["mail", "push"]);
  assert.deepEqual(areasOf(["src/instrumentation.ts", "src/lib/scrub-event.ts"]), ["glitchtip"]);
  assert.deepEqual(areasOf(["src/lib/analytics/events.ts"]), ["plausible"]);
  assert.deepEqual(areasOf(["scripts/smoke.mjs", "Dockerfile"]), ["stack"]);
});

test("a missing secret is named with the area it blocks; present ones pass", () => {
  const missing = missingSecrets(["search", "glitchtip"], { STAGING_NESHAN_API_KEY: "k" });
  assert.deepEqual(
    missing.map((m) => m.secret),
    ["STAGING_NESHAN_SEARCH_API_KEY", "STAGING_NESHAN_MAP_KEY", "STAGING_SENTRY_DSN"],
  );
  assert.equal(missing[0].area, "search");
  assert.deepEqual(missingSecrets(["mail", "push", "stack"], {}), [], "mock mail and generated VAPID keys need no secret");
  assert.deepEqual(missingSecrets(["glitchtip"], { STAGING_SENTRY_DSN: "https://x@y/1" }), []);
});

test("the env file carries the staging variables and turns Neshan search on", () => {
  const env = { STAGING_NESHAN_API_KEY: "a", STAGING_NESHAN_SEARCH_API_KEY: "b", STAGING_NESHAN_MAP_KEY: "c", STAGING_SENTRY_DSN: "d" };
  assert.deepEqual(envFileLines(["search", "glitchtip"], env), [
    "NESHAN_API_KEY=a",
    "NESHAN_SEARCH_API_KEY=b",
    "NEXT_PUBLIC_NESHAN_MAP_KEY=c",
    "NEXT_PUBLIC_SENTRY_DSN=d",
    "NESHAN_SEARCH=1",
    "NEXT_PUBLIC_MAP_PROVIDER=neshan",
  ]);
  assert.deepEqual(envFileLines(["mail"], env), []);
});
