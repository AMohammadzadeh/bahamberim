import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { VISITOR_COOKIE, ACQUISITION_COOKIE } from '../../src/lib/acquisition.ts';
import { chromium } from '@playwright/test';
import { pii } from './privacy.mjs';

export async function withDeadline(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('browser_delivery_timeout')), timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}

// Exercises only shipped code. No SDK imported into the page and no public probe route.
export async function browserProbe({ target, base, runId, synthetic }) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(target.timeoutMs);
    page.setDefaultNavigationTimeout(target.timeoutMs);
    const errors = [];
    const assets = [];
    page.on('pageerror', () => errors.push('page_error'));
    page.on('response', res => { if (res.url().includes('/_next/') && !res.ok()) assets.push('asset_failed'); });
    page.on('requestfailed', req => { if (req.url().includes('/_next/')) assets.push('asset_failed'); });
    for (const route of target.routes) {
      const res = await page.goto(base + route.path);
      if (!res?.ok() || !await page.getByText(route.text, { exact: false }).first().isVisible()) throw Error('route_not_rendered');
      await withDeadline(page.locator('img').evaluateAll(async images => {
        for (const image of images) { await image.decode(); const rect = image.getBoundingClientRect(); if (!rect.width || !rect.height) throw Error('image_not_rendered'); }
      }), target.timeoutMs);
    }
    await page.goto(base);
    const html = await page.content();
    // App Router serializes the build ID as the RSC payload's `b` field.
    if (!html.includes(`\\"b\\":\\"${target.buildId}\\"`) && !html.includes(`"buildId":"${target.buildId}"`)) throw Error('stale_build');
    await page.goto(base + '/dev/emails');
    if (!await page.getByRole('heading', { name: 'این صفحه پیدا نشد', exact: true }).isVisible() || await page.locator('input, textarea').count()) throw Error('outbox_exposed');
    if (errors.length || assets.length) throw Error('browser_or_asset_error');
    if (!synthetic) return { buildId: target.buildId };
    await page.goto(base + '/signin/password');
    const cookieSnapshot = async () => (await context.cookies()).sort((a, b) =>
      JSON.stringify([a.domain, a.path, a.name]).localeCompare(JSON.stringify([b.domain, b.path, b.name])));
    const cookiesBefore = await cookieSnapshot();
    if (cookiesBefore.some(cookie => ![VISITOR_COOKIE, ACQUISITION_COOKIE].includes(cookie.name))) throw Error('server_probe_unexpected_cookie');
    const serverTrace = randomBytes(16).toString('hex');
    let sent = 0;
    await page.route('**/signin/password', async route => {
      const req = route.request();
      if (req.method() !== 'POST' || !req.headers()['next-action']) return route.continue();
      if (++sent !== 1) return route.abort();
      // Number.normalize throws before throttle/db/session/mail work in loginWithPassword.
      await route.continue({ postData: JSON.stringify([{ username: 115, password: pii.password }]), headers: {
        ...req.headers(), 'sentry-trace': `${serverTrace}-${randomBytes(8).toString('hex')}-0`,
        'x-release-probe-email': pii.email, 'x-release-probe-phone': pii.phone,
      } });
    });
    await page.locator('#username').fill('release_probe');
    await page.locator('#password').fill(pii.password);
    const response = page.waitForResponse(res => res.request().method() === 'POST' && res.request().headers()['next-action']);
    await page.locator('button[type=submit]').click();
    const actionResponse = await response;
    if ((await actionResponse.headerValues('set-cookie')).length) throw Error('server_probe_created_cookie');
    if (sent !== 1) throw Error('server_probe_repeat');
    await page.getByText('مشکلی پیش اومد. دوباره امتحان کن', { exact: true }).waitFor({ state: 'visible' });
    if (!isDeepStrictEqual(await cookieSnapshot(), cookiesBefore)) throw Error('server_probe_created_cookie');
    const envelope = page.waitForResponse(res => res.request().method() === 'POST' && new URL(res.url()).origin === target.glitchtip.origin && res.url().includes('/envelope/'), { timeout: target.timeoutMs }).catch(() => { throw Error('browser_delivery_timeout'); });
    await page.evaluate(({ runId, pii }) => {
      setTimeout(() => { throw new Error(`Release probe ${runId} ${pii.email} ${pii.phone} password=${pii.password} otp=${pii.otp}`); }, 0);
    }, { runId, pii });
    const delivered = await envelope;
    if (!delivered.ok()) throw Error('browser_delivery_rejected');
    await withDeadline(delivered.finished(), target.timeoutMs);
    const req = delivered.request();
    if (!new URL(req.url()).pathname.includes(`/api/${target.glitchtip.projectId}/`)) throw Error('wrong_project');
    const header = JSON.parse(req.postData().split('\n')[0]);
    if (!/^[a-f0-9]{32}$/.test(header.event_id)) throw Error('invalid_browser_event');
    return { buildId: target.buildId, browserId: header.event_id, serverTrace };
  } finally { await browser.close(); }
}
