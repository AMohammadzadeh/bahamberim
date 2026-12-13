import { expect, test } from "./fixtures";
import { signIn, signUpWithPassword } from "./sign-in";

const CODE = "12345";

test("a username account: sign up with a verified email, sign in by password or by email code, same lists", async ({ page }) => {
  // ---------- sign up: the account is made only after the email's code ----------
  await page.goto("/signin");
  await page.getByRole("link", { name: "ورود یا ساخت حساب با نام کاربری و رمز عبور" }).click();
  await page.getByRole("button", { name: "حساب نداری؟ بساز" }).click();
  await page.locator("#display-name").fill("سارا");
  await page.locator("#username").fill("Sara_E2E");
  await page.locator("#password").fill("a fine long passphrase");
  await page.locator("#signup-email").fill("sara.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByRole("heading", { name: "تأیید ایمیل" })).toBeVisible();

  // a wrong code makes no account
  await page.locator("#signup-code").fill("00000");
  await page.getByRole("button", { name: "تأیید و ساخت حساب" }).click();
  await expect(page.getByText("کد درست نیست")).toBeVisible();

  // the right code does
  await page.locator("#signup-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و ساخت حساب" }).click();
  await expect(page.getByRole("heading", { name: "هنوز لیستی نداری" })).toBeVisible();

  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("لیست من");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();

  // ---------- the profile shows the username and the verified email ----------
  await page.goto("/profile");
  await expect(page.getByText("sara_e2e").first()).toBeVisible();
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

  // ---------- and so does the email code ----------
  await page.goto("/profile");
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.goto("/signin");
  await page.locator("#email").fill("sara.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill(CODE);
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await expect(page.getByText("لیست من")).toBeVisible();
});

test("sign-up refuses an email that already has an account and does not merge the two", async ({ page }) => {
  // an email-only account
  await signIn(page, "taken.e2e@example.com", "صاحب ایمیل");
  await page.goto("/profile");
  await page.getByRole("button", { name: "خروج از حساب" }).click();

  await page.goto("/signin/password?mode=register");
  await page.locator("#display-name").fill("دیگری");
  await page.locator("#username").fill("someone_else");
  await page.locator("#password").fill("a fine long passphrase");
  await page.locator("#signup-email").fill("taken.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator("#signup-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و ساخت حساب" }).click();
  await expect(page.getByText("این ایمیل قبلاً حساب داره")).toBeVisible();

  // no username account was made
  await page.goto("/signin/password");
  await page.locator("#username").fill("someone_else");
  await page.locator("#password").fill("a fine long passphrase");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page.getByText("نام کاربری یا رمز عبور درست نیست")).toBeVisible();
});

test("a forgotten password comes back through the verified email, on the same account and lists", async ({ page }) => {
  // ---------- sign up with a verified email and make a list ----------
  await signUpWithPassword(page, {
    name: "نیما",
    username: "nima_reset",
    password: "the first passphrase",
    email: "nima.reset@example.com",
  });
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("لیست نیما");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  await page.goto("/profile");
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

  // the username as the password is refused, and the same code still works after fixing it
  await page.locator("#reset-code").fill(CODE);
  await page.locator("#new-password").fill("nima_reset");
  await page.getByRole("button", { name: "تغییر رمز و ورود" }).click();
  await expect(page.getByText("این رمز خیلی ساده‌ست")).toBeVisible();
  await page.locator("#new-password").fill("the second passphrase");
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

test("an older username account without an email adds and verifies one in My account, then signs in by code", async ({ page }) => {
  // seeded by scripts/e2e-seed-legacy.mjs: made before sign-up asked for an email
  await page.goto("/signin/password");
  await page.locator("#username").fill("legacy_e2e");
  await page.locator("#password").fill("an older passphrase");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("لیست قدیمی");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();

  // ---------- the profile shows no email; nothing can reach them yet ----------
  await page.goto("/profile");
  await expect(page.getByText("legacy_e2e").first()).toBeVisible();
  await expect(page.getByText("ثبت نشده")).toBeVisible();
  await page.getByRole("link", { name: /اعلان‌ها\s*خاموش/ }).click();
  await expect(page.getByRole("button", { name: "افزودن ایمیل" })).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.goto("/profile");

  // a wrong code does not attach the email; the right one does
  await page.getByRole("button", { name: /ایمیل\s*ثبت نشده/ }).click();
  await page.locator("#add-email").fill("legacy.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator("#email-code").fill("00000");
  await page.getByRole("button", { name: "تأیید و افزودن" }).click();
  await expect(page.getByText("کد درست نیست")).toBeVisible();
  await page.locator("#email-code").fill(CODE);
  await page.getByRole("button", { name: "تأیید و افزودن" }).click();
  await expect(page.getByText("legacy.e2e@example.com").first()).toBeVisible();

  // ---------- the email code now reaches the same account and list ----------
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.goto("/signin");
  await page.locator("#email").fill("legacy.e2e@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill(CODE);
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await expect(page.getByText("لیست قدیمی")).toBeVisible();
});

test("signed-out legacy owner uses a support key and inbox code", async ({ page }) => {
  await page.goto("/signin/password/reset");
  await page.getByText("ایمیل ثبت نکردم").click();
  await page.locator("#reset-email").fill("recover@example.com");
  const send = page.getByRole("button", { name: "ارسال کد تأیید" });
  await expect(send).toBeDisabled();
  await page.locator("#recovery-key").fill("c".repeat(32));
  await send.click();
  await page.locator("#reset-code").fill(CODE);
  await page.locator("#new-password").fill("my recovered passphrase");
  await page.getByRole("button", { name: "تغییر رمز و ورود" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  await page.goto("/profile");
  await expect(page.getByText("recover_e2e").first()).toBeVisible();
  await expect(page.getByText("recover@example.com").first()).toBeVisible();
});
