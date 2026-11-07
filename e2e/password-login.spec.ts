import { expect, test } from "./fixtures";

const CODE = "12345";

test("a username account: sign up, add and verify an email later, keep the same lists", async ({ page }) => {
  // ---------- sign up with a username and password ----------
  await page.goto("/signin");
  await page.getByRole("link", { name: "ورود یا ساخت حساب با نام کاربری و رمز عبور" }).click();
  await page.getByRole("button", { name: "حساب نداری؟ بساز" }).click();
  await page.locator("#display-name").fill("سارا");
  await page.locator("#username").fill("Sara_E2E");
  await page.locator("#password").fill("a fine long passphrase");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page.getByRole("heading", { name: "هنوز لیستی نداری" })).toBeVisible();

  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("لیست من");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();

  // ---------- the profile shows the username and no email yet ----------
  await page.goto("/profile");
  await expect(page.getByText("sara_e2e").first()).toBeVisible();
  await expect(page.getByText("ثبت نشده")).toBeVisible();
  // without an email nothing can reach them yet: the notifications screen offers to add one
  await page.getByRole("link", { name: /اعلان‌ها\s*خاموش/ }).click();
  await expect(page.getByRole("button", { name: "افزودن ایمیل" })).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.goto("/profile");

  // a wrong code does not attach the email
  await page.getByRole("button", { name: /ایمیل\s*ثبت نشده/ }).click();
  await page.locator("#add-email").fill("sara.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator("#email-code").fill("00000");
  await page.getByRole("button", { name: "تأیید و افزودن" }).click();
  await expect(page.getByText("کد درست نیست")).toBeVisible();

  // the right code does
  await page.locator("#email-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و افزودن" }).click();
  await expect(page.getByText("sara.e2e@example.com").first()).toBeVisible();

  // ---------- sign out; a wrong password gets the same generic message ----------
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.goto("/signin/password");
  await page.locator("#username").fill("sara_e2e");
  await page.locator("#password").fill("the wrong password");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("نام کاربری یا رمز عبور درست نیست")).toBeVisible();
  await page.locator("#username").fill("nobody_at_all");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("نام کاربری یا رمز عبور درست نیست")).toBeVisible();

  // ---------- the right password gets the same account and list back ----------
  await page.locator("#username").fill("sara_e2e");
  await page.locator("#password").fill("a fine long passphrase");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("لیست من")).toBeVisible();

  // ---------- and so does the email code, now that the email is verified ----------
  await page.goto("/profile");
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.goto("/signin");
  await page.locator("#email").fill("sara.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill(CODE);
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await expect(page.getByText("لیست من")).toBeVisible();
});

test("a forgotten password comes back through the verified email, on the same account and lists", async ({ page }) => {
  // ---------- register, make a list, verify an email ----------
  await page.goto("/signin/password?mode=register");
  await page.locator("#display-name").fill("نیما");
  await page.locator("#username").fill("nima_reset");
  await page.locator("#password").fill("the first passphrase");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("لیست نیما");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();

  await page.goto("/profile");
  await page.getByRole("button", { name: /ایمیل\s*ثبت نشده/ }).click();
  await page.locator("#add-email").fill("nima.reset@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator("#email-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و افزودن" }).click();
  await expect(page.getByText("nima.reset@example.com").first()).toBeVisible();
  await page.getByRole("button", { name: "خروج از حساب" }).click();

  // ---------- forget the password ----------
  await page.goto("/signin/password");
  await page.getByRole("link", { name: "رمز عبور رو فراموش کردی؟" }).click();
  await expect(page.getByRole("heading", { name: "بازیابی رمز عبور" })).toBeVisible();

  // an address on no username account leads nowhere, even with its code
  await page.locator("#reset-email").fill("stranger.reset@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator("#reset-code").fill(CODE);
  await page.locator("#new-password").fill("the second passphrase");
  await page.getByRole("button", { name: "تغییر رمز و ورود" }).click();
  await expect(page.getByText("این ایمیل روی هیچ حسابی با نام کاربری ثبت نشده")).toBeVisible();
  await page.getByRole("button", { name: "ایمیل رو اشتباه زدم" }).click();

  // a wrong code changes nothing
  await page.locator("#reset-email").fill("Nima.Reset@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByText("nima.reset@example.com")).toBeVisible();
  await page.locator("#reset-code").fill("00000");
  await page.locator("#new-password").fill("the second passphrase");
  await page.getByRole("button", { name: "تغییر رمز و ورود" }).click();
  await expect(page.getByText("این کد درست نیست")).toBeVisible();

  // the right code sets the new password and signs the same account in
  await page.locator("#reset-code").fill(CODE);
  await page.getByRole("button", { name: "تغییر رمز و ورود" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await expect(page.getByText("لیست نیما")).toBeVisible();

  // ---------- sign out; the old password no longer works, the new one does ----------
  await page.goto("/profile");
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.goto("/signin/password");
  await page.locator("#username").fill("nima_reset");
  await page.locator("#password").fill("the first passphrase");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("نام کاربری یا رمز عبور درست نیست")).toBeVisible();
  await page.locator("#password").fill("the second passphrase");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("لیست نیما")).toBeVisible();
});
