// Starts the app for the end-to-end tests: a production build with an empty database,
// mock email, and the built-in fake place search, so nothing depends on the internet.
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, rmSync } from "node:fs";

const port = process.env.E2E_PORT ?? "3100";
const env = {
  ...process.env,
  NEXT_DIST_DIR: ".next-e2e",
  PGLITE_DIR: ".data/e2e",
  MAIL_MODE: "mock",
  PASSWORD_LOGIN: "1",
  TRUSTED_PROXY_HOPS: "1", // the fixture supplies one forwarded address to the direct test server
  PRODUCT_EVENTS: "1", // exercise first-party collection only on this disposable database
  BOXAPI_DATA_TRIAL: "0",
  BOXAPI_DATA_TOKEN: "",
  PLACE_SEARCH_URL: "fake",
  NEXT_PUBLIC_MAP_PROVIDER: "osm", // keep the tests off the network even if .env.local selects Neshan
  NEXT_PUBLIC_SENTRY_DSN: "", // no error reports from test runs, even if .env.local sets a DSN
  APP_URL: `http://localhost:${port}`,
  CRON_SECRET: "e2e-secret",
  BOXAPI_ACCOUNT_ID: "e2e-brand",
  BOXAPI_WEBHOOK_SECRET: "e2e-signing-only",
  BOXAPI_VENUE_IMPORT: "1",
  DEV_PAGES: "1",
  AUTH_SECRET: "e2e-only-secret",
};

rmSync(".data/e2e", { recursive: true, force: true });
rmSync(".data/e2e-off", { recursive: true, force: true });
const build = spawnSync("npx", ["next", "build"], { env, stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);
// one account from before sign-up asked for an email (username and password, no email)
const seed = spawnSync("node", ["scripts/e2e-seed-legacy.mjs", env.PGLITE_DIR], { env, stdio: "inherit" });
if (seed.status !== 0) process.exit(seed.status ?? 1);

const pilot = spawnSync("node", ["scripts/e2e-seed-legacy.mjs", ".data/e2e-off", "pilot"], { env, stdio: "inherit" });
if (pilot.status !== 0) process.exit(pilot.status ?? 1);

const server = spawn("npx", ["next", "start", "-p", port], { env, stdio: ["inherit", "pipe", "inherit"], shell: true });
// Tests inspect the real production server's stdout, including its JSON request logs.
server.stdout.pipe(createWriteStream(".next-e2e/server.log"));
server.stdout.pipe(process.stdout);
// Exercise the disabled runtime against the same build and an isolated empty database.
const offPort = String(Number(port) + 100);
const off = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", offPort], {
  env: { ...env, BOXAPI_VENUE_IMPORT: "0", PRODUCT_EVENTS: "0", APP_URL: `http://localhost:${offPort}`, PGLITE_DIR: ".data/e2e-off", DATABASE_URL: "" },
  stdio: ["ignore", "ignore", "inherit"],
});
const stop = () => { off.kill(); server.kill(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => { off.kill(); process.exit(code ?? 0); });
