import { mkdir } from "node:fs/promises";
import { type Page, expect, test } from "@playwright/test";

async function signIn(page: Page, email: string, name: string, startFrom: string | null = "/signin") {
  if (startFrom) await page.goto(startFrom);
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByRole("heading", { name: "کد رو از ایمیلت وارد کن" })).toBeVisible();
  await page.locator('input[aria-label="رقم ۱"]').fill("12345");
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  if (new URL(page.url()).pathname.startsWith("/onboarding/name")) {
    await page.locator("#name").fill(name);
    await page.getByRole("button", { name: "ادامه" }).click();
  }
}

test("two loaded edit forms detect conflict, preserve the saved note, and recover after reload", async ({ browser, page }) => {
  await signIn(page, "concurrent-a@example.com", "علی");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("آزمایش ویرایش هم‌زمان");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[^/]+$/);
  const listPath = new URL(page.url()).pathname;
  await page.goto(`${listPath}/add/form?name=${encodeURIComponent("جای آزمایشی")}`);
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByText("به لیست اضافه شد")).toBeVisible();
  const placePath = await page.getByRole("link", { name: /جای آزمایشی/ }).getAttribute("href");
  expect(placePath).toBeTruthy();
  await page.goto(`${listPath}/invite`);
  const inviteUrl = (await page.getByTestId("invite-url").textContent())?.trim() ?? "";
  const memberContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const member = await memberContext.newPage();
    await member.goto(inviteUrl);
    await member.getByRole("link", { name: "ورود و پیوستن" }).click();
    await signIn(member, "concurrent-b@example.com", "سارا", null);
    await expect(member).toHaveURL(new RegExp(`${listPath}$`));
    await mkdir("tmp/195", { recursive: true });
    for (const theme of ["light", "dark"]) {
      await memberContext.addCookies([{ name: "theme", value: theme, url: page.url() }]);
      await page.goto(`${placePath}/edit`);
      await member.goto(`${placePath}/edit`);
      const oldName = await member.locator("#place-name").inputValue();
      const oldNote = await member.locator("#place-note").inputValue();
      const note = `QA note A saved before B name change (${theme})`;
      const name = `نام تازهٔ سارا (${theme})`;
      await page.locator("#place-note").fill(note);
      await page.getByRole("button", { name: "ذخیرهٔ تغییرها" }).click();
      await expect(page).toHaveURL(new RegExp(`${placePath}$`));
      await expect(page.getByText(note, { exact: true })).toBeVisible();
      await member.locator("#place-name").fill(name);
      await member.getByRole("button", { name: "ذخیرهٔ تغییرها" }).click();
      await expect(member.getByRole("main").getByRole("alert")).toContainText("این جا بعد از باز کردن فرم تغییر کرده");
      await expect(member).toHaveURL(new RegExp(`${placePath}/edit$`));
      await expect(member.locator("#place-name")).toHaveValue(name);
      await expect(member.locator("#place-note")).toHaveValue(oldNote);
      await expect(member.getByText("تغییرها ذخیره شد", { exact: true })).toHaveCount(0);
      await member.getByRole("main").getByRole("alert").scrollIntoViewIfNeeded();
      expect(await member.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await member.screenshot({ path: `tmp/195/conflict-${theme}.png`, fullPage: true });
      await page.reload();
      await expect(page.getByRole("heading", { name: oldName, exact: true })).toBeVisible();
      await expect(page.getByText(note, { exact: true })).toBeVisible();
      // Reload is the explicit resolution: review the latest values before saving again.
      await member.reload();
      await expect(member.locator("#place-note")).toHaveValue(note);
      await member.locator("#place-name").fill(name);
      await member.getByRole("button", { name: "ذخیرهٔ تغییرها" }).click();
      await expect(member).toHaveURL(new RegExp(`${placePath}$`));
      await page.reload();
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
      await expect(page.getByText(note, { exact: true })).toBeVisible();
    }
  } finally {
    await memberContext.close();
  }
});
