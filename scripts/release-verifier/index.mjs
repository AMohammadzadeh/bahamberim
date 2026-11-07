import { createHash, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { assertPrivate } from './privacy.mjs';

const origin = z.string().url().refine(value => { const u = new URL(value); return u.origin === value && !u.username && !u.password; });
const route = z.string().regex(/^\/(?!\/)[\w/.-]*$/);
// #114's verified manifest owns the file digests; do not regenerate deployment archives here.
export function identityFromArtifact(manifest, buildId) {
  const files = z.array(z.object({ file: z.string(), sha256: z.string().regex(/^[a-f0-9]{64}$/) })).parse(manifest.runtime?.files);
  return { sourceSha: manifest.sourceSha, buildId, assets: files
    .filter(entry => /^\.next\/static\/.*\.(js|css)$/.test(entry.file))
    .map(entry => ({ path: '/_next/' + entry.file.slice('.next/'.length), sha256: entry.sha256 })) };
}
export const targetSchema = z.object({
  version: z.literal(1), environment: z.enum(['staging', 'production']),
  origins: z.array(origin).min(1).max(5), release: z.string().regex(/^[\w.-]{1,80}$/),
  sourceSha: z.string().regex(/^[a-f0-9]{40}$/), buildId: z.string().regex(/^[\w-]{1,100}$/),
  assets: z.array(z.object({ path: z.string().regex(/^\/_next\/static\/[\w/.-]+\.(js|css)$/), sha256: z.string().regex(/^[a-f0-9]{64}$/) }).strict()).min(1).max(500),
  routes: z.array(z.object({ path: route, text: z.string().min(1).max(200) }).strict()).min(1).max(15).refine(routes => routes.some(route => route.path === '/'), 'Welcome route required'),
  glitchtip: z.object({ origin, organization: z.string().regex(/^[\w-]+$/), project: z.string().regex(/^[\w-]+$/), projectId: z.string().regex(/^\d+$/) }).strict(),
  attempts: z.number().int().min(1).max(12).default(6), delayMs: z.number().int().min(0).max(10000).default(5000),
  timeoutMs: z.number().int().min(100).max(30000).default(10000),
}).strict();

export function parseTarget(input, authorization) {
  const target = targetSchema.parse(input);
  for (const value of [...target.origins, target.glitchtip.origin]) {
    const url = new URL(value);
    if (target.environment === 'staging' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('staging_requires_loopback');
    if (target.environment === 'production' && url.protocol !== 'https:') throw Error('https_required');
  }
  if (target.environment === 'production' && authorization !== target.release) throw Error('production_authorization_required');
  return target;
}

export async function verifyRelease(input, { authorization, token, browserProbe, fetchImpl = fetch } = {}) {
  // Validate before any network or browser activity. No environment/default target.
  const target = parseTarget(input, authorization);
  const report = { version: 1, runId: randomUUID(), environment: target.environment, release: target.release,
    sourceSha: target.sourceSha, buildId: target.buildId, startedAt: new Date().toISOString(), results: [] };
  const request = async (url, options = {}) => {
    try { return await fetchImpl(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(target.timeoutMs) }); }
    catch { throw Error('network_timeout_or_unavailable'); }
  };
  async function check(name, fn) {
    try { const details = await fn(); report.results.push({ name, status: 'pass', ...details }); return true; }
    catch (error) { report.results.push({ name, status: 'fail', reason: error.name === 'TimeoutError' ? 'browser_timeout' : /^[a-z_]+$/.test(error.message) ? error.message : 'unexpected_failure',
      ...(/^[a-f0-9-]{32,36}$/i.test(error.eventId ?? '') ? { eventId: error.eventId } : {}) }); return false; }
  }
  const api = async path => {
    if (!token) throw Error('missing_access');
    const res = await request(`${target.glitchtip.origin}/api/0/${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if ([401, 403].includes(res.status)) throw Error('missing_access');
    if (res.status === 404) throw Error('wrong_project_or_missing_access');
    if (!res.ok) throw Error('readback_unavailable');
    return res.json();
  };
  const projectPath = `projects/${target.glitchtip.organization}/${target.glitchtip.project}/`;
  const access = await check('glitchtip_access', async () => {
    const project = await api(projectPath);
    if (String(project.id) !== target.glitchtip.projectId) throw Error('wrong_project');
  });
  for (let i = 0; i < target.origins.length; i++) {
    const base = target.origins[i];
    const ready = await check(`origin_${i}_identity`, async () => {
      for (let attempt = 0; attempt < target.attempts; attempt++) {
        try {
          const health = await request(`${base}/api/health`);
          if (health.status !== 200 || (await health.json()).ok !== true) throw Error('health_failed');
          // Exact content hashes from the validated artifact, not READY or an arbitrary 200.
          let hasDsn = false;
          for (const asset of target.assets) {
            const res = await request(base + asset.path);
            const bytes = Buffer.from(await res.arrayBuffer());
            if (res.status !== 200 || createHash('sha256').update(bytes).digest('hex') !== asset.sha256) throw Error('stale_build');
            for (const match of bytes.toString().matchAll(/https?:\/\/[a-z0-9]+@[^"'\s\\]+/gi)) {
              const dsn = new URL(match[0]);
              if (!/^\/\d+$/.test(dsn.pathname)) continue; // SDK documentation/example URLs are not configured DSNs.
              if (`${dsn.protocol}//${dsn.host}` !== target.glitchtip.origin || dsn.pathname !== `/${target.glitchtip.projectId}`) throw Error('wrong_project');
              hasDsn = true;
            }
          }
          if (!hasDsn) throw Error('missing_dsn');
          return { transport: new URL(base).protocol === 'https:' ? 'https' : 'loopback_http' };
        } catch (error) { if (attempt + 1 === target.attempts) throw error; }
        await sleep(target.delayMs);
      }
    });
    if (!ready) { report.results.push({ name: `origin_${i}_browser`, status: 'skipped', reason: 'identity_failed' }); continue; }
    let events;
    const rendered = await check(`origin_${i}_browser`, async () => {
      if (!browserProbe) throw Error('browser_unavailable');
      for (let attempt = 0; attempt < target.attempts; attempt++) {
        try { events = await browserProbe({ target, base, runId: report.runId, synthetic: i === 0 && access }); break; }
        catch (error) {
          // These failures occur before synthetic events. Never retry a sent probe.
          if (!['stale_build', 'route_not_rendered'].includes(error.message) || attempt + 1 === target.attempts) throw error;
          await sleep(target.delayMs);
        }
      }
      return { buildId: events.buildId };
    });
    if (i !== 0 || !rendered || !access) continue;
    let receiverFilteringVerified = false;
    for (const kind of ['browser', 'server']) await check(`${kind}_delivery_privacy`, async () => {
      for (let attempt = 0; attempt < target.attempts; attempt++) {
        const list = await api(`${projectPath}events/?per_page=30`);
        if (!Array.isArray(list)) throw Error('invalid_readback');
        for (const item of list) {
          const id = item.eventID ?? item.eventId ?? item.id;
          if (!/^[a-f0-9-]{32,36}$/i.test(id)) continue;
          const event = await api(`${projectPath}events/${id}/`);
          const match = kind === 'browser' ? id.replaceAll('-', '') === events.browserId : event.contexts?.trace?.trace_id === events.serverTrace;
          if (!match) continue;
          if (event.platform !== (kind === 'server' ? 'node' : 'javascript')) throw Error('wrong_platform');
          if (!/^\d+$/.test(String(event.groupID))) throw Error('invalid_readback');
          const raw = await api(`organizations/${target.glitchtip.organization}/issues/${event.groupID}/events/${id}/json/`);
          if (String(raw.project) !== target.glitchtip.projectId) throw Error('wrong_project');
          try {
            const privacy = assertPrivate(raw, { allowAbsentIp: kind === 'server' && receiverFilteringVerified });
            if (kind === 'browser') receiverFilteringVerified = true;
            return { eventId: id, ...privacy, verifiedAt: new Date().toISOString() };
          }
          catch (error) { error.eventId = id; throw error; }
        }
        if (attempt + 1 < target.attempts) await sleep(target.delayMs);
      }
      throw Error('delivery_timeout');
    });
  }
  for (const kind of ['browser', 'server']) {
    const name = `${kind}_delivery_privacy`;
    if (!report.results.some(result => result.name === name)) report.results.push({ name, status: 'skipped', reason: 'prerequisite_failed' });
  }
  report.finishedAt = new Date().toISOString();
  report.ok = report.results.every(result => result.status === 'pass');
  return report;
}
