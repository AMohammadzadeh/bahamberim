import { expect, test } from "@playwright/test";

test("a campaign survives sign-in and list creation while the browser ID survives a new session", async ({ page, context }) => {
  await page.goto("/?utm_source=instagram&utm_medium=paid_social&utm_campaign=analytics_e2e");
  const visitor = (await context.cookies()).find((cookie) => cookie.name === "bb_visitor");
  expect(visitor).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(visitor?.expires).toBeGreaterThan(Date.now() / 1000 + 89 * 86_400);
  await page.goto("/signin/password");
  await page.getByRole("button", { name: "حساب نداری؟ بساز" }).click();
  await page.locator("#display-name").fill("آزمایش آمار");
  await page.locator("#username").fill("analytics_e2e");
  await page.locator("#password").fill("test-only-long-passphrase");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("Analytics fixture");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[0-9a-f-]+$/);
  const acquisition = (await context.cookies()).find((cookie) => cookie.name === "bb_acquisition");
  expect(JSON.parse(decodeURIComponent(acquisition?.value ?? ""))).toMatchObject({
    acquisition: { source: "instagram", medium: "paid_social", campaign: "analytics_e2e", landingPath: "/" },
  });
  // An expired acquisition session must not change the persistent browser identity.
  await context.clearCookies({ name: "bb_acquisition" });
  await page.goto("/lists");
  expect((await context.cookies()).find((cookie) => cookie.name === "bb_visitor")?.value).toBe(visitor?.value);
  expect((await context.cookies()).find((cookie) => cookie.name === "bb_acquisition")?.value).not.toBe(acquisition?.value);
});

test("a new session on client navigation reconciles its landing after the layout is reused", async ({ page, context }) => {
  await page.goto("/?utm_source=spa_e2e");
  await context.clearCookies({ name: "bb_acquisition" });
  const posted = page.waitForResponse((response) => response.url().endsWith("/api/product-events/session") && response.request().method() === "POST");
  await page.getByRole("link", { name: "شروع کنیم" }).first().click();
  await expect(page.locator("#email")).toBeVisible();
  expect((await posted).status()).toBe(204);
  expect((await context.cookies()).some((cookie) => cookie.name === "bb_acquisition")).toBe(true);
});
