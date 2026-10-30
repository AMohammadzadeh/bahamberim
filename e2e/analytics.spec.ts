import { expect, test } from "@playwright/test";

test("with no Plausible config, the browser reports nothing and the relay forwards nothing", async ({ page, request }) => {
  test.skip(Boolean(process.env.PLAUSIBLE_HOST), "only without config");

  const reports: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/e") reports.push(r.url());
  });

  await page.goto("/signin");
  await expect(page.locator("#email")).toBeVisible();
  await page.goto("/join/not-a-real-token-123");
  await expect(page.getByRole("heading", { name: "این لینک دعوت دیگه معتبر نیست" })).toBeVisible();

  await expect(page.locator("html")).not.toHaveAttribute("data-analytics");
  expect(reports).toEqual([]);

  const relay = await request.post("/api/e", { data: { name: "pageview", path: "/" } });
  expect(relay.status()).toBe(204);
});
