// Run only on a disposable, loopback-bound stack. Never sign a test with a live account.
import { strict as assert } from "node:assert";
import { createHmac, randomUUID } from "node:crypto";

const { APP_PORT = "3100", BOXAPI_WEBHOOK_SECRET: secret, BOXAPI_ACCOUNT_ID: account } = process.env;
assert(account === "boxapi-staging" && secret?.trim(), "Set the staging account and a throwaway webhook secret");
assert(/^\d{1,5}$/.test(APP_PORT), "Expected a local port");
const endpoint = "http://127.0.0.1:" + APP_PORT + "/api/webhooks/boxapi";
const timestamp = String(Math.floor(Date.now() / 1000));
const body = JSON.stringify({
  event_type: "messaging", account_id: account, event_id: randomUUID(),
  data: { message: { attachments: [
    { type: "ig_reel", payload: { title: "کافه نمونه", url: "https://www.instagram.com/reel/BoxApiSmoke/" } },
  ] } },
});
const digest = createHmac("sha256", secret).update(timestamp + ".").update(body).digest("hex");

async function post(raw, expected) {
  const response = await fetch(endpoint, {
    method: "POST", redirect: "error", body: raw, signal: AbortSignal.timeout(10_000),
    headers: {
      "content-type": "application/json",
      "x-boxapi-timestamp": timestamp,
      "x-boxapi-signature": "sha256=" + digest,
    },
  });
  assert.equal(response.status, expected);
  assert.equal(await response.text(), "");
}

await post(body + " ", 401);
await post(body, 200);
await post(body, 200);
console.log("PASS BoxAPI tampered body 401, signed delivery 200, retry 200. Check the two trial log entries.");
