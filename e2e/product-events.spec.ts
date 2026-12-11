import { expect, test } from "./fixtures";
import { signIn, signUpWithPassword } from "./sign-in";

test("a campaign survives sign-in and list creation while the browser ID survives a new session", async ({ page, context }) => {
  await page.goto("/?utm_source=instagram&utm_medium=paid_social&utm_campaign=analytics_e2e");
  const visitor = (await context.cookies()).find((cookie) => cookie.name === "bb_visitor");
  expect(visitor).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(visitor?.expires).toBeGreaterThan(Date.now() / 1000 + 89 * 86_400);
  await signUpWithPassword(page, {
    name: "آزمایش آمار",
    username: "analytics_e2e",
    password: "test-only-long-passphrase",
    email: "analytics.e2e@example.com",
  });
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
  await page.getByRole("link", { name: "شروع کنیم" }).click();
  await expect(page.locator("#email")).toBeVisible();
  expect((await posted).status()).toBe(204);
  expect((await context.cookies()).some((cookie) => cookie.name === "bb_acquisition")).toBe(true);
});

test("disabled collection makes no requests or add checkpoints", async ({ page, baseURL }) => {
  const origin = new URL(baseURL!);
  origin.port = String(Number(origin.port) + 100);
  const requests: string[] = [];
  page.on("request", r => {
    if (r.url().includes("/api/product-events/")) requests.push(r.url());
  });
  await signIn(page, "off@example.com", "علی", new URL("/signin", origin).href);
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("آزمایش");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.getByText("اولین جا رو اضافه کن").waitFor();
  const list = page.url();
  await page.goto(list + "/invite");
  await expect(page.getByRole("img", { name: "کد QR لینک دعوت" })).toBeVisible();
  await page.goto(list + "/add");
  await page.getByLabel("جست‌وجوی جا").fill("آزمایش");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  expect(await page.evaluate(() => sessionStorage.getItem("bahamberim:add-attempt"))).toBeNull();
  await page.goto(list);
  await expect(page.getByText("اولین جا رو اضافه کن")).toBeVisible();
  expect(requests).toEqual([]);
});
