import { type Page, expect } from "@playwright/test";

const CODE = "12345";

/** Signs in with an email (mock mail: the code is always 12345) and picks a name for a new account. */
/** `startFrom` null means the browser is already on the sign-in screen (for example after tapping an invite). */
export async function signIn(page: Page, email: string, name: string, startFrom: string | null = "/signin") {
  if (startFrom) await page.goto(startFrom);
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByRole("heading", { name: "کد رو از ایمیلت وارد کن" })).toBeVisible();
  await page.locator('input[aria-label="رقم ۱"]').fill(CODE);
  // the code is accepted by itself; wait for the page to leave the sign-in screens
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  if (new URL(page.url()).pathname.startsWith("/onboarding/name")) {
    await page.locator("#name").fill(name);
    await page.getByRole("button", { name: "ادامه" }).click();
  }
}


/** Signs up with a username and password; the email is verified with the mock code before the account exists. */
export async function signUpWithPassword(
  page: Page,
  account: { name: string; username: string; password: string; email: string },
) {
  await page.goto("/signin/password?mode=register");
  await page.locator("#display-name").fill(account.name);
  await page.locator("#username").fill(account.username);
  await page.locator("#password").fill(account.password);
  await page.locator("#signup-email").fill(account.email);
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByRole("heading", { name: "تأیید ایمیل" })).toBeVisible();
  await page.locator("#signup-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و ساخت حساب" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
}
