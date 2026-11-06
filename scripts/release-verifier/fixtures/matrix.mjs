// Run against an explicitly supplied LOCAL Docker fixture target and existing fixture token.
// Network fault injection wraps real responses; it never substitutes a successful result.
import { readFile, writeFile } from 'node:fs/promises';
import { parseTarget, verifyRelease } from '../index.mjs';
import { browserProbe } from '../browser.mjs';
import { pii } from '../privacy.mjs';
import { createHash } from 'node:crypto';
const [file, output] = process.argv.slice(2);
const target = parseTarget(JSON.parse(await readFile(file, 'utf8')));
if (target.environment !== 'staging') throw Error('local_fixture_only');
target.attempts = 2; target.delayMs = 100;
const results = [];
async function run(name, input, expected, fetchImpl = fetch) {
  const report = await verifyRelease(input, { token: process.env.GLITCHTIP_READ_TOKEN, browserProbe, fetchImpl });
  const passed = expected === 'pass' ? report.ok : report.results.some(result => result.reason === expected);
  results.push({ name, expected, passed, report });
  if (!passed) throw Error(`fixture_case_failed:${name}`);
}
try {
  await run('first', target, 'pass');
  await run('repeat', target, 'pass');
  await run('wrong_project', { ...target, glitchtip: { ...target.glitchtip, projectId: '99999' } }, 'wrong_project');
  await run('stale_asset', { ...target, assets: target.assets.map((asset, i) => i === 0 ? { ...asset, sha256: '0'.repeat(64) } : asset) }, 'stale_build');
  const withoutDsn = new Map();
  const missingTarget = structuredClone(target);
  for (const asset of missingTarget.assets) {
    const bytes = await (await fetch(target.origins[0] + asset.path, { signal: AbortSignal.timeout(target.timeoutMs) })).text();
    const body = bytes.replace(/https?:\/\/[a-z0-9]+@[^"'\s\\]+/gi, '');
    asset.sha256 = createHash('sha256').update(body).digest('hex');
    withoutDsn.set(target.origins[0] + asset.path, body);
  }
  await run('missing_dsn_response', missingTarget, 'missing_dsn', async (url, options) => {
    if (withoutDsn.has(url)) return new Response(withoutDsn.get(url));
    return fetch(url, options);
  });
  await run('delivery_timeout', target, 'delivery_timeout', async (url, options) => {
    if (url.includes('/events/?')) return Response.json([]);
    return fetch(url, options);
  });
  await run('failed_scrubbing_readback', target, 'privacy_failed', async (url, options) => {
    const response = await fetch(url, options);
    if (!url.endsWith('/json/')) return response;
    return Response.json({ ...await response.json(), extra: pii });
  });
} finally {
  await writeFile(output, JSON.stringify({ fixture: 'local-docker-real-glitchtip', faultInjection: true, results }, null, 2));
}
