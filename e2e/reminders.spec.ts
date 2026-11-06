import { expect, test } from "@playwright/test";

test("weekly reminder: sent with waiting places, protected by a secret, and the unsubscribe link works", async ({ page, request }) => {
  // someone with a list and a place still to do
  await page.goto("/signin");
  await page.locator("#email").fill("maryam@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill("12345");
  await page.waitForURL(/onboarding\/name/);
  await page.locator("#name").fill("مریم");
  await page.getByRole("button", { name: "ادامه" }).click();
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("سفرهای مریم");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.getByRole("link", { name: "اولین جا رو اضافه کن" }).click();
  await page.getByRole("link", { name: /دستی اضافه کن/ }).click();
  await page.locator("#place-name").fill("کافه‌ی پشت بوم");
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByRole("link", { name: /کافه‌ی پشت بوم/ })).toBeVisible();

  // the reminder endpoint refuses strangers
  expect((await request.post("/api/cron/reminders")).status()).toBe(401);
  expect((await request.post("/api/cron/reminders", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);

  // with the secret it sends, and sends only once a week
  const first = await request.post("/api/cron/reminders", { headers: { authorization: "Bearer e2e-secret" } });
  expect(first.ok()).toBe(true);
  expect((await first.json()).sent).toBeGreaterThanOrEqual(1);
  const second = await request.post("/api/cron/reminders", { headers: { authorization: "Bearer e2e-secret" } });
  expect((await second.json()).sent).toBe(0);

  // the email lists the waiting place and carries an unsubscribe link
  await page.goto("/dev/emails");
  const mail = page.locator("li").filter({ hasText: "maryam@example.com · weekly_reminder" }).first();
  await expect(mail).toContainText("کافه‌ی پشت بوم");
  const link = (await mail.textContent())?.match(/https?:\/\/\S+\/unsubscribe\?\S+/)?.[0];
  expect(link).toBeTruthy();

  // opening the link (no sign-in needed) switches the reminder off
  await page.goto(link as string);
  await expect(page.getByRole("heading", { name: "ایمیل یادآوری خاموش شد" })).toBeVisible();
  await page.goto("/profile");
  // no phone-notification keys in the e2e server, so email is the only channel
  await page.getByRole("link", { name: /اعلان‌ها\s*فقط ایمیل/ }).click();
  await expect(page.getByRole("heading", { name: "اعلان‌ها" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "یادآوری آخر هفته" })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "ایمیل برای جای جدید" })).toHaveAttribute("aria-checked", "true");

  // a damaged link does nothing
  await page.goto(`${link}x`);
  await expect(page.getByRole("heading", { name: "این لینک درست نیست" })).toBeVisible();
});
