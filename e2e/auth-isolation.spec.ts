import { expect, test } from "./fixtures";
import { config } from "../src/lib/config";

// Both tests fill an address's quota: a shared localhost bucket makes the second fail.
for (const person of ["first", "second"]) {
  test(`email code quota is isolated for the ${person} test and still enforced within it`, async ({ page }) => {
    for (let i = 0; i < config.maxCodesPerAddress; i++) {
      await page.goto("/signin");
      await page.locator("#email").fill(`quota-${person}-${i}@example.com`);
      await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
      await expect(page.getByLabel("رقم ۱")).toBeVisible();
    }
    await page.goto("/signin");
    await page.locator("#email").fill(`quota-${person}-blocked@example.com`);
    await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText("چند بار درخواست دادی");
    await expect(page.getByLabel("رقم ۱")).toHaveCount(0);
  });
}
