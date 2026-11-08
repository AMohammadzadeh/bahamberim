import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { verifyRelease } from './release-verifier/index.mjs';
import { pii } from './release-verifier/privacy.mjs';

const browserId = 'b'.repeat(32), serverId = 'd'.repeat(32), serverTrace = 'c'.repeat(32);
function event(kind) {
  return { groupID:'1',project:1,platform:kind==='server'?'node':'javascript',user:{ip_address:'[Filtered]'},
    contexts:{trace:{trace_id:kind==='server'?serverTrace:browserId}},request:{url:'https://example.invalid/signin/password',method:'POST'},
    exception:{values:[{stacktrace:{frames:[{filename:'app.js',lineno:1}]}}]} };
}
async function readback(t, {browser=event('browser'), server=event('server')}={}) {
  const http = createServer((req,res) => {
    const base = `http://127.0.0.1:${http.address().port}`;
    if(req.url==='/_next/static/app.js') {res.end(`const dsn="${base.replace('://','://abc@')}/1"`);return;}
    res.setHeader('Content-Type','application/json');
    const data = req.url==='/api/health'?{ok:true}
      :req.url.endsWith('/events/?per_page=30')?[{eventID:browserId},{eventID:serverId}]
      :req.url.includes(browserId)?browser:req.url.includes(serverId)?server:{id:'1',scrubIPAddresses:true};
    res.end(JSON.stringify(data));
  });
  http.listen(0,'127.0.0.1'); await once(http,'listening');
  t.after(()=>new Promise(resolve=>{http.close(resolve);http.closeAllConnections();}));
  const base=`http://127.0.0.1:${http.address().port}`;
  const bundle=`const dsn="${base.replace('://','://abc@')}/1"`;
  return verifyRelease({version:1,environment:'staging',origins:[base],release:'readback-fixture',sourceSha:'a'.repeat(40),buildId:'fixture',
    assets:[{path:'/_next/static/app.js',sha256:createHash('sha256').update(bundle).digest('hex')}],routes:[{path:'/',text:'Welcome'}],
    glitchtip:{origin:base,organization:'fixture',project:'fixture',projectId:'1'},attempts:1,delayMs:0,timeoutMs:1000},
    {token:'local-fixture-only',browserProbe:async()=>({buildId:'fixture',browserId,serverTrace})});
}

test('raw HTTP readback may omit server user/IP after the same project proves browser IP filtering', async t => {
  const server=event('server'); delete server.user;
  const report=await readback(t,{server});
  assert.equal(report.ok,true,JSON.stringify(report.results));
  assert.equal(report.results.find(result=>result.name==='server_delivery_privacy').frames,1);
});

test('absent server IP is reported separately from receiver-filtered browser IP', async t => {
  const server=event('server'); delete server.user;
  const report=await readback(t,{server});
  assert.equal(report.results.find(result=>result.name==='browser_delivery_privacy').ipAddress,'filtered');
  assert.equal(report.results.find(result=>result.name==='server_delivery_privacy').ipAddress,'absent');
});

test('server omission cannot replace independent browser filtering evidence', async t => {
  const server=event('server'), browser=event('browser'); delete server.user; delete browser.user;
  const report=await readback(t,{server,browser});
  assert.equal(report.ok,false);
  for(const kind of ['browser','server']) assert.equal(report.results.find(result=>result.name===kind+'_delivery_privacy').reason,'ip_not_filtered');
});

for (const [name, alter, reason] of [
  ['exposed user IP', data=>{data.user={ip_address:'198.51.100.5'};}, 'privacy_failed'],
  ['exposed top-level IP', data=>{data.ip_address='198.51.100.5';}, 'ip_not_filtered'],
  ['personal user fields', data=>{data.user={email:'other@example.invalid'};}, 'privacy_failed'],
  ['synthetic personal values', data=>{data.extra={email:pii.email};}, 'privacy_failed'],
  ['request headers', data=>{data.request.headers={authorization:'fixture-only'};}, 'private_request_fields'],
  ['frame locals', data=>{data.exception.values[0].stacktrace.frames[0].vars={password:'fixture-only'};}, 'private_frame_fields'],
  ['missing stack', data=>{delete data.exception;}, 'missing_stack'],
]) {
  test(`absent-IP acceptance still rejects ${name}`, async t => {
    const server=event('server'); delete server.user; alter(server);
    const report=await readback(t,{server});
    assert.equal(report.ok,false);
    assert.equal(report.results.find(result=>result.name==='server_delivery_privacy').reason,reason);
    assert.ok(!JSON.stringify(report).includes('fixture-only'));
  });
}
