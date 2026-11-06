import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("concurrent production requests share their response ID with route-handler logs", async ({ request }) => {
  const responses = await Promise.all([1, 2].map(() => request.get("/api/health?code=48213", {
    headers: { "x-request-id": "forged", "x-log-route": "/join/privateInvite" },
  })));
  const ids = responses.map((response) => response.headers()["x-request-id"]);
  expect(ids[0]).toMatch(uuid);
  expect(ids[1]).toMatch(uuid);
  expect(ids[0]).not.toBe(ids[1]);
  for (const response of responses) expect(await response.json()).toEqual({ ok: true });
  await expect.poll(async () => {
    const lines = (await readFile(".next-e2e/server.log", "utf8")).split("\n").filter((line) => line.startsWith("{"));
    for (const id of ids) {
      const records = lines.map((line) => JSON.parse(line)).filter((record) => record.requestId === id);
      if (records.length !== 2) return false;
      expect(records.map((record) => record.message)).toEqual(["request received", "health check passed"]);
      for (const record of records) expect(record.route).toBe("/api/health");
      expect(JSON.stringify(records)).not.toMatch(/48213|forged|privateInvite/);
    }
    return true;
  }).toBe(true);
});

test("a real server action inherits the proxy ID without explicit context arguments", async ({ page }) => {
  await page.goto("/signin");
  const responsePromise = page.waitForResponse((response) => response.request().method() === "POST" && !!response.request().headers()["next-action"]);
  await page.getByLabel("ایمیل").fill("log-test@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  const response = await responsePromise;
  const id = response.headers()["x-request-id"];
  expect(id).toMatch(uuid);
  await expect.poll(async () => {
    const lines = (await readFile(".next-e2e/server.log", "utf8")).split("\n").filter((line) => line.startsWith("{"));
    const records = lines.map((line) => JSON.parse(line)).filter((record) => record.requestId === id);
    expect(JSON.stringify(records)).not.toContain("log-test@example.com");
    return records.map((record) => record.message);
  }).toEqual(["request received", "action completed"]);
});
