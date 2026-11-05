// Exercise the final image as shipped, without exposing a port or contacting a service.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const image = process.argv[2];
if (!image || image.startsWith("-") || process.argv.length !== 3) {
  console.error("Usage: node scripts/check-image-cache.mjs <built-image>");
  process.exit(2);
}
const container = `image-cache-${randomUUID()}`;
let stage = "container startup";
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] }).trim();
const inspect = `
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const cache = '/app/.next/cache';
  assert.equal(process.getuid(), 1000, 'image must run as UID1000');
  assert.equal(fs.statSync(cache).uid, 1000, 'cache must belong to UID1000');
  fs.accessSync(cache, fs.constants.W_OK);
  for (const file of ['/app', '/app/server.js', '/app/.next', '/app/.next/server', '/app/.next/static', '/app/public', '/app/drizzle']) {
    assert.equal(fs.statSync(file).uid, 0, file + ' must remain root-owned');
    assert.throws(() => fs.accessSync(file, fs.constants.W_OK), file + ' must remain immutable');
  }
  console.log('UID1000; writable cache; immutable application files');
`;
const optimize = `
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  (async () => {
    const url = 'http://127.0.0.1:3000/_next/image?url=%2Fwelcome.webp&w=640&q=75';
    let response;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { response = await fetch(url, { signal: AbortSignal.timeout(5000) }); break; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    assert.ok(response?.ok, 'optimizer must return HTTP 200');
    assert.ok(response.headers.get('content-type')?.startsWith('image/'));
    assert.ok((await response.arrayBuffer()).byteLength > 0, 'optimized image must contain bytes');
    const second = await fetch(url, { signal: AbortSignal.timeout(5000) });
    assert.equal(second.status, 200);
    assert.equal(second.headers.get('x-nextjs-cache'), 'HIT', 'repeat request must use the cache');
    assert.ok(fs.readdirSync('/app/.next/cache/images', { recursive: true }).some(file => fs.statSync('/app/.next/cache/images/' + file).isFile()), 'optimizer must persist an image');
    console.log(JSON.stringify({ first: response.headers.get('x-nextjs-cache'), repeat: second.headers.get('x-nextjs-cache') }));
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
`;
try {
  docker("run", "--detach", "--network", "none", "--name", container,
    "--env", "NEXT_PUBLIC_SENTRY_DSN=", "--env", "MAIL_MODE=smtp", "--env", "DEV_PAGES=0", image);
  stage = "cache permissions";
  console.log(docker("exec", container, "node", "-e", inspect));
  stage = "image optimization";
  console.log(docker("exec", container, "node", "-e", optimize));
  stage = "server restart";
  docker("restart", container);
  stage = "image optimization after restart";
  const retained = JSON.parse(docker("exec", container, "node", "-e", optimize));
  stage = "persistent cache reuse";
  assert.equal(retained.first, "HIT", "cache must survive a server restart");
  stage = "permission logs";
  const logs = spawnSync("docker", ["logs", container], { encoding: "utf8", timeout: 10_000 });
  assert.equal(logs.status, 0, "container logs must be readable");
  assert.doesNotMatch(logs.stdout + logs.stderr, /EACCES|permission denied|Failed to write image to cache/i);
} catch (error) {
  // Docker diagnostics can contain application configuration; keep them private.
  console.error(`FAIL: final-image cache check at ${stage} (${error.code || error.name})`);
  process.exitCode = 1;
} finally {
  try { docker("rm", "--force", container); }
  catch {
    console.error(`FAIL: could not remove task container ${container}`);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log("PASS: optimized image persisted and reused after restart; no cache-permission errors; container removed");
