import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("successful health probes keep unique response IDs without writing routine logs", async ({ request }) => {
  const responses = await Promise.all([1, 2].map(() => request.get("/api/health?code=48213", {
    headers: { "x-request-id": "forged", "x-log-route": "/join/privateInvite" },
  })));
  const ids = responses.map((response) => response.headers()["x-request-id"]);
  expect(ids[0]).toMatch(uuid);
  expect(ids[1]).toMatch(uuid);
  expect(ids[0]).not.toBe(ids[1]);
  for (const response of responses) expect(await response.json()).toEqual({ ok: true });
  // Wait for a later non-health record so absence is checked after stdout has flushed.
  const barrier = await request.get("/signin");
  const barrierId = barrier.headers()["x-request-id"];
  await expect.poll(async () => {
    const lines = (await readFile(".next-e2e/server.log", "utf8")).split("\n").filter((line) => line.startsWith("{"));
    const records = lines.map((line) => JSON.parse(line));
    return records.some((record) => record.requestId === barrierId);
  }).toBe(true);
  const lines = (await readFile(".next-e2e/server.log", "utf8")).split("\n").filter((line) => line.startsWith("{"));
  const records = lines.map((line) => JSON.parse(line));
  expect(records.filter((record) => ids.includes(record.requestId))).toEqual([]);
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
