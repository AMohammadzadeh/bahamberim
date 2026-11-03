// Smoke check against a running staging stack (docs/staging.md). No dependencies.
//
//   npm run smoke                       # BASE_URL defaults to http://localhost:3100
//   BASE_URL=http://localhost:3200 npm run smoke
//
// Reads .env.staging from the current directory when present (CRON_SECRET, MAIL_MODE, DEV_PAGES,
// NESHAN_API_KEY, ...) without overriding variables already set in the environment.
// Every check prints PASS, FAIL or SKIP (not configured); the exit code is 1 when anything FAILs.
// Only HTTP-reachable behaviour is checked; the rest prints "manual:" with what to click.
//
// TODO when merged: #53 (GlitchTip) adds a check that a thrown test error reaches the staging
// project; #54 (Plausible) adds a check that POST /api/e is accepted and the event shows up in the
// staging site. Both must read their env var from .env.staging and SKIP when it is empty.

import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

loadEnvFile(".env.staging");

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const TIMEOUT_MS = 10_000;
const results = [];

await check("health", async () => {
  const res = await get("/api/health");
  if (res.status !== 200) return fail(`status ${res.status}`);
  const body = await res.json().catch(() => null);
  if (!body || body.ok !== true) return fail(`body ${JSON.stringify(body)}`);
  return pass("200 {ok:true}");
});

await check("home page", async () => {
  const res = await get("/");
  if (res.status !== 200) return fail(`status ${res.status}`);
  const html = await res.text();
  if (!html.includes("<html")) return fail("no HTML");
  return pass("200 HTML");
});

await check("cron reminders route", async () => {
  // Only proves the route is wired and protected. Never triggers a send: that would email every
  // user in the staging database. docs/staging.md shows the curl for a real send.
  if (!process.env.CRON_SECRET) return skip("CRON_SECRET not set");
  const res = await fetch(`${BASE_URL}/api/cron/reminders`, { method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return fail("404: CRON_SECRET is not set inside the container");
  if (res.status !== 401) return fail(`status ${res.status} without a token (expected 401)`);
  return pass("401 without token");
});

await check("mail", async () => {
  const mode = process.env.MAIL_MODE ?? "mock";
  if (mode === "mock") {
    if (process.env.DEV_PAGES !== "1") return skip("MAIL_MODE=mock and DEV_PAGES is not 1");
    const res = await get("/dev/emails");
    if (res.status !== 200) return fail(`/dev/emails status ${res.status}`);
    return pass("mock outbox at /dev/emails answers 200");
  }
  if (!process.env.SMTP_HOST) return fail("MAIL_MODE=smtp but SMTP_HOST is empty");
  return manual("MAIL_MODE=smtp: request a sign-in code for YOUR OWN address on /login and confirm it arrives; never use another person's address");
});

await check("place search (Photon / Neshan)", async () => {
  const url = process.env.PLACE_SEARCH_URL?.trim() ?? "";
  const reverseKey = process.env.NESHAN_API_KEY?.trim() ?? "";
  const searchKey = process.env.NESHAN_SEARCH_API_KEY?.trim() || reverseKey;
  if (url === "fake") {
    if (process.env.DEV_PAGES === "1" && process.env.MAIL_MODE === "mock") {
      return skip("PLACE_SEARCH_URL=fake with DEV_PAGES=1 and MAIL_MODE=mock; fixtures only, no real service");
    }
    return manual("expect search unavailable: PLACE_SEARCH_URL=fake requires DEV_PAGES=1 and MAIL_MODE=mock in the production image");
  }
  // Search is a server action, not a route: there is nothing to GET. The container runs in production mode.
  if (!url && !(searchKey && process.env.NESHAN_SEARCH === "1")) {
    const reverse = reverseKey ? "drop a pin and expect a Neshan address" : "address lookup is also unavailable";
    return manual(`sign in, open a list, add a place and expect search unavailable (no Photon URL or activated Neshan search); ${reverse}`);
  }
  const where = url ? `Photon at ${url}` : "Neshan search";
  const reverse = url || reverseKey ? "drop a pin and expect an address" : "address lookup is unavailable (NESHAN_API_KEY not set)";
  return manual(`sign in, open a list, add a place, type "چیز فکتوری" and expect results (${where}); ${reverse}`);
});

await check("map (Neshan / OSM tiles)", async () => {
  const provider = process.env.NEXT_PUBLIC_MAP_PROVIDER ?? "";
  if (provider !== "neshan") return skip("NEXT_PUBLIC_MAP_PROVIDER is not neshan; OpenStreetMap tiles are used");
  if (!process.env.NEXT_PUBLIC_NESHAN_MAP_KEY) return fail("NEXT_PUBLIC_MAP_PROVIDER=neshan but NEXT_PUBLIC_NESHAN_MAP_KEY is empty");
  return manual("open a list with places and confirm the Neshan map draws (build arg; rebuild after changing the key)");
});

await check("push (VAPID)", async () => {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return skip("VAPID keys not set");
  return manual("on a phone, turn phone notifications on in settings and trigger one by adding a place in a shared list");
});

const failed = count("FAIL");
console.log(`\n${results.length} checks against ${BASE_URL}: ${count("PASS")} pass, ${failed} fail, ${count("SKIP")} skip, ${count("MANUAL")} manual`);
process.exit(failed ? 1 : 0);

// ---------------------------------------------------------------------------------------------

async function check(name, fn) {
  let result;
  try {
    result = await fn();
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    const code = error?.cause?.code;
    const hint = code === "ECONNREFUSED" || code === "EACCES" ? ` (nothing listens at ${BASE_URL}; is the stack up?)` : "";
    result = fail(timedOut ? `no answer within ${TIMEOUT_MS / 1000}s` : `${code ?? String(error?.message ?? error)}${hint}`);
  }
  results.push(result);
  console.log(`${result.state.padEnd(6)} ${name}: ${result.note}`);
}

async function get(path) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(BASE_URL + path, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      if (attempt >= 2) throw error;
      await sleep(1000);
    }
  }
}

function pass(note) { return { state: "PASS", note }; }
function fail(note) { return { state: "FAIL", note }; }
function skip(note) { return { state: "SKIP", note: `not configured (${note})` }; }
function manual(note) { return { state: "MANUAL", note: `manual: ${note}` }; }
function count(state) { return results.filter((r) => r.state === state).length; }

function loadEnvFile(file) {
  let text;
  try { text = readFileSync(file, "utf8"); } catch { return; }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    const hash = value.search(/\s#/);
    if (hash >= 0 && !/^["']/.test(value)) value = value.slice(0, hash).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    if (!(key in process.env)) process.env[key] = value;
  }
}
