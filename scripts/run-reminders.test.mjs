import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { test } from "node:test";
import { runReminders } from "./run-reminders.mjs";

async function fixture(t, response = { sent: 2, failed: 0 }, status = 200) {
  const calls = [];
  const server = createServer((req, res) => {
    calls.push({ path: req.url, method: req.method, authorization: req.headers.authorization });
    res.writeHead(req.url === "/missing" ? 503 : req.url === "/heartbeat" ? 200 : status, { "content-type": "application/json" });
    res.end(JSON.stringify(response));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { calls, env: { REMINDERS_APP_URL: origin, CRON_SECRET: "local-test-secret", REMINDERS_HEARTBEAT_URL: `${origin}/heartbeat` } };
}

test("POSTs with bearer authentication and acknowledges completed work with a heartbeat", async (t) => {
  const { calls, env } = await fixture(t);
  assert.deepEqual(await runReminders(env), { sent: 2, failed: 0 });
  assert.deepEqual(calls, [
    { path: "/api/cron/reminders", method: "POST", authorization: "Bearer local-test-secret" },
    { path: "/heartbeat", method: "POST", authorization: undefined },
  ]);
});

test("missing configuration cannot trigger work", async (t) => {
  const { calls, env } = await fixture(t);
  for (const key of Object.keys(env)) {
    await assert.rejects(runReminders({ ...env, [key]: "" }));
  }
  assert.deepEqual(calls, []);
});

test("failed requests cannot produce a healthy heartbeat", async (t) => {
  for (const status of [401, 404, 429, 500]) {
    await t.test(String(status), async (t) => {
      const { calls, env } = await fixture(t, { error: "failed" }, status);
      await assert.rejects(runReminders(env));
      assert.deepEqual(calls.map((call) => call.path), ["/api/cron/reminders"]);
    });
  }
});

test("a successful HTTP response must contain a valid completed sent count", async (t) => {
  for (const body of [null, {}, { sent: 1 }, { sent: 1, failed: -1 }, { sent: 1, failed: "1" }, { sent: 1, failed: 0.5 }, { sent: -1 }, { sent: 0.5 }, { sent: "2" }]) {
    await t.test(JSON.stringify(body), async (t) => {
      const { calls, env } = await fixture(t, body);
      await assert.rejects(runReminders(env));
      assert.equal(calls.length, 1);
    });
  }
});

test("a completed run with no eligible recipients still sends a heartbeat", async (t) => {
  const { calls, env } = await fixture(t, { sent: 0, failed: 0 });
  assert.deepEqual(await runReminders(env), { sent: 0, failed: 0 });
  assert.equal(calls.at(-1).path, "/heartbeat");
});

test("a rejected heartbeat fails the job without retrying reminder delivery", async (t) => {
  const { calls, env } = await fixture(t);
  await assert.rejects(runReminders({ ...env, REMINDERS_HEARTBEAT_URL: `${env.REMINDERS_APP_URL}/missing` }));
  assert.equal(calls.filter((call) => call.path === "/api/cron/reminders").length, 1);
});

test("unsafe configuration fails before sending the bearer secret", async (t) => {
  const { calls, env } = await fixture(t);
  for (const change of [
    { CRON_SECRET: " \n" },
    { REMINDERS_APP_URL: "http://example.com" },
    { REMINDERS_APP_URL: "https://user:password@example.com" },
    { REMINDERS_HEARTBEAT_URL: "http://example.com/ping" },
  ]) {
    await assert.rejects(runReminders({ ...env, ...change }));
  }
  assert.equal(calls.length, 0);
});

test("redirects cannot leak credentials or signal completion", async (t) => {
  const { calls, env } = await fixture(t, { sent: 0, failed: 0 }, 302);
  await assert.rejects(runReminders(env));
  assert.equal(calls.length, 1);
});

test("network failure cannot produce a heartbeat", async (t) => {
  const { calls, env } = await fixture(t);
  const closed = createServer();
  await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${closed.address().port}`;
  await new Promise((resolve) => closed.close(resolve));
  await assert.rejects(runReminders({ ...env, REMINDERS_APP_URL: origin }));
  assert.equal(calls.length, 0);
});

test("delivery failures still heartbeat a completed run and retain safe counts", async (t) => {
  const { calls, env } = await fixture(t, { sent: 2, failed: 1 });
  assert.deepEqual(await runReminders(env), { sent: 2, failed: 1 });
  assert.equal(calls.at(-1).path, "/heartbeat");
});

test("CLI flags delivery failure after heartbeating the completed batch", async (t) => {
  const { calls, env } = await fixture(t, { sent: 2, failed: 1 });
  const child = spawn(process.execPath, [fileURLToPath(new URL("./run-reminders.mjs", import.meta.url))], {
    env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });
  assert.equal(code, 1);
  assert.match(output, /"sent":2,"failed":1,"heartbeat":"ok"/);
  assert.equal(calls.at(-1).path, "/heartbeat");
  assert.ok(!output.includes(env.CRON_SECRET));
  assert.ok(!output.includes(env.REMINDERS_HEARTBEAT_URL));
});
