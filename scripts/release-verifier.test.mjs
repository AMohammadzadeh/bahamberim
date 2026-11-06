import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseTarget, verifyRelease } from './release-verifier/index.mjs';
import { pii } from './release-verifier/privacy.mjs';
import { withDeadline } from './release-verifier/browser.mjs';

const bundle = 'const dsn="http://abc@127.0.0.1:8000/1"';
const digest = text => createHash('sha256').update(text).digest('hex');
const target = { version: 1, environment: 'staging', origins: ['http://127.0.0.1:3115'], release: 'fixture', sourceSha: 'a'.repeat(40), buildId: 'fixture-build',
  assets: [{ path: '/_next/static/probe.js', sha256: digest(bundle) }], routes: [{ path: '/', text: 'Welcome' }],
  glitchtip: { origin: 'http://127.0.0.1:8000', organization: 'fixture', project: 'fixture', projectId: '1' }, attempts: 2, delayMs: 0, timeoutMs: 100 };
const browserId = 'b'.repeat(32), serverTrace = 'c'.repeat(32);
const event = (kind, leak = false) => ({ groupID: '1', project: 1, platform: kind === 'server' ? 'node' : 'javascript', user: { ip_address: '[Filtered]' },
  contexts: { trace: { trace_id: kind === 'server' ? serverTrace : browserId } },
  exception: { values: [{ stacktrace: { frames: [{ filename: 'app.js', lineno: 1 }] } }] }, ...(leak ? { extra: pii } : {}) });
function dependencies({ body = bundle, projectId = '1', events = true, leak = false, token = 'private-access-token', browserProbe } = {}) {
  return { token, browserProbe: browserProbe ?? (async () => ({ buildId: target.buildId, browserId, serverTrace })), fetchImpl: async url => {
    if (url.endsWith('/api/health')) return Response.json({ ok: true });
    if (url.includes('/_next/static/')) return new Response(body);
    if (url.endsWith('/events/?per_page=30')) return Response.json(events ? [{ eventID: browserId }, { eventID: 'd'.repeat(32) }] : []);
    if (url.includes(`/events/${browserId}/`)) return Response.json(event('browser', leak));
    if (url.includes(`/events/${'d'.repeat(32)}/`)) return Response.json(event('server', leak));
    return Response.json({ id: projectId });
  } };
}
const reason = (report, text) => report.results.some(result => result.reason === text);
test('a response that never finishes has a bounded deadline', async () => {
  await assert.rejects(withDeadline(new Promise(() => {}), 10), /browser_delivery_timeout/);
});
test('repeated verification produces fresh correlated, sanitized reports', async () => {
  const first = await verifyRelease(target, dependencies());
  const second = await verifyRelease(target, dependencies());
  assert.equal(first.ok, true); assert.equal(second.ok, true); assert.notEqual(first.runId, second.runId);
  assert.ok(!JSON.stringify(first).includes('private-access-token'));
});
test('stale build prevents browser and synthetic side effects', async () => {
  const report = await verifyRelease(target, dependencies({ body: 'old bundle', browserProbe: () => { assert.fail('must not probe'); } }));
  assert.ok(reason(report, 'stale_build'));
});
test('old rendered build retries before sending probes, delivery failures never retrigger', async () => {
  let calls = 0;
  const report = await verifyRelease(target, dependencies({ browserProbe: async () => {
    if (++calls === 1) throw Error('stale_build');
    return { buildId: target.buildId, browserId, serverTrace };
  } }));
  assert.equal(report.ok, true); assert.equal(calls, 2);
  calls = 0;
  const failed = await verifyRelease(target, dependencies({ browserProbe: async () => { calls++; throw Error('browser_delivery_timeout'); } }));
  assert.equal(calls, 1); assert.ok(reason(failed, 'browser_delivery_timeout'));
});
test('wrong project and missing access differ from delivery timeout', async () => {
  assert.ok(reason(await verifyRelease(target, dependencies({ projectId: '2' })), 'wrong_project'));
  assert.ok(reason(await verifyRelease(target, dependencies({ token: '' })), 'missing_access'));
  assert.ok(reason(await verifyRelease(target, dependencies({ events: false })), 'delivery_timeout'));
});
test('missing DSN and wrong baked DSN are explicit failures', async () => {
  const missing = 'no monitoring configured';
  assert.ok(reason(await verifyRelease({ ...target, assets: [{ ...target.assets[0], sha256: digest(missing) }] }, dependencies({ body: missing })), 'missing_dsn'));
  const wrong = bundle.replace('/1', '/2');
  assert.ok(reason(await verifyRelease({ ...target, assets: [{ ...target.assets[0], sha256: digest(wrong) }] }, dependencies({ body: wrong })), 'wrong_project'));
});
test('failed scrubbing never emits raw event data in report', async () => {
  const report = await verifyRelease(target, dependencies({ leak: true }));
  assert.ok(reason(report, 'privacy_failed'));
  for (const value of Object.values(pii)) assert.ok(!JSON.stringify(report).includes(value));
});
test('production and nonlocal staging targets reject before network', async () => {
  assert.throws(() => parseTarget({ ...target, origins: ['https://example.com'] }), /staging_requires_loopback/);
  const production = { ...target, environment: 'production', origins: ['https://example.com'], glitchtip: { ...target.glitchtip, origin: 'https://errors.example.com' } };
  assert.throws(() => parseTarget(production), /production_authorization_required/);
  assert.equal(parseTarget(production, 'fixture').release, 'fixture');
});
test('network errors cannot leak diagnostics or credentials', async () => {
  const report = await verifyRelease(target, { token: 'secret', fetchImpl: async () => { throw Error('private https://secret@host'); } });
  assert.ok(reason(report, 'network_timeout_or_unavailable')); assert.ok(!JSON.stringify(report).includes('secret@'));
});
