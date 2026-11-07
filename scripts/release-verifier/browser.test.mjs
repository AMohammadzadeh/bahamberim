import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { browserProbe } from './browser.mjs';
import { pii } from './privacy.mjs';

async function fixture(t, { analytics = true, before = [], actionCookies = [], mutateCookie = false } = {}) {
  const actions = [];
  const browserId = 'b'.repeat(32);
  const server = createServer(async (req, res) => {
    if (req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      if (req.url === '/signin/password') {
        actions.push({ body: JSON.parse(Buffer.concat(chunks).toString()), trace: req.headers['sentry-trace'] });
        if (actionCookies.length) res.setHeader('Set-Cookie', actionCookies);
      }
      res.end('{}');
      return;
    }
    const cookies = [...(analytics ? ['bb_visitor=fixture-visitor; Path=/; HttpOnly; SameSite=Lax', 'bb_acquisition=fixture-acquisition; Path=/; HttpOnly; SameSite=Lax'] : []), ...before];
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(req.url === '/dev/emails' ? '<h1>این صفحه پیدا نشد</h1>' : `<!doctype html><h1>Welcome</h1>
      <form><input id="username"><input id="password"><button type="submit">submit</button></form><p id="error"></p>
      <script>
        window.build={"buildId":"fixture-build"};
        document.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault();
          await fetch('/signin/password', {method:'POST',headers:{'next-action':'fixture-action'},body:'[]'});
          ${mutateCookie ? "document.cookie='bb_visitor=changed; Path=/other';" : ''}
          document.querySelector('#error').textContent='مشکلی پیش اومد. دوباره امتحان کن';
        });
        addEventListener('error', () => fetch('/api/1/envelope/', {method:'POST',body:JSON.stringify({event_id:'${browserId}'})+'\\n{}'}));
      </script>`);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { actions, browserId, run: () => browserProbe({base, runId:'cookie-fixture', synthetic:true,
    target:{timeoutMs:5000,buildId:'fixture-build',routes:[{path:'/',text:'Welcome'}],glitchtip:{origin:base,projectId:'1'}}}) };
}

test('production browser probe preserves pre-existing analytics cookies without creating a session', async t => {
  const app = await fixture(t);
  const result = await app.run();
  assert.equal(result.buildId, 'fixture-build');
  assert.equal(result.browserId, app.browserId);
  assert.match(result.serverTrace, /^[a-f0-9]{32}$/);
  assert.deepEqual(app.actions.map(action => action.body), [[{username:115,password:pii.password}]]);
  assert.ok(app.actions[0].trace.startsWith(result.serverTrace + '-'));
});

test('browser probe still works with collection disabled', async t => {
  const app = await fixture(t, {analytics:false});
  assert.equal((await app.run()).browserId, app.browserId);
});

for (const cookie of ['bb_session=unexpected; Path=/; HttpOnly', 'bb_visitor=fixture-visitor; Path=/; HttpOnly']) {
  test(`malformed action cannot set ${cookie.split('=')[0]}, even an existing analytics cookie`, async t => {
    const app = await fixture(t, {actionCookies:[cookie]});
    await assert.rejects(app.run(), /server_probe_created_cookie/);
    assert.equal(app.actions.length, 1);
  });
}

for (const cookie of ['bb_session=unexpected; Path=/; HttpOnly', 'other=unexpected; Path=/']) {
  test(`pre-existing ${cookie.split('=')[0]} prevents the synthetic action`, async t => {
    const app = await fixture(t, {before:[cookie]});
    await assert.rejects(app.run(), /server_probe_unexpected_cookie/);
    assert.equal(app.actions.length, 0);
  });
}

test('a new cookie at a different path fails even with an allowed analytics name', async t => {
  const app = await fixture(t, {mutateCookie:true});
  await assert.rejects(app.run(), /server_probe_created_cookie/);
  assert.equal(app.actions.length, 1);
});
