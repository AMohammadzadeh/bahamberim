import { expect, test } from "./fixtures";

test("policies and support are linked before sign-in, from both sign-in methods and the welcome footer", async ({ page, context }) => {
  for (const entry of ["/", "/signin", "/signin/password"]) {
    await page.goto(entry);
    const navigation = page.getByRole("navigation", { name: "لینک‌های پایین صفحه" });
    const support = navigation.getByRole("link", { name: "پشتیبانی", exact: true });
    await expect(support).toHaveAttribute("href", "https://t.me/bahamberim_support_bot");
    await expect(support).toHaveAttribute("target", "_blank");
    await expect(support).toHaveAttribute("rel", "noopener noreferrer");
    await navigation.getByRole("link", { name: "حریم خصوصی", exact: true }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("حریم خصوصی");
    await page.getByRole("link", { name: "شرایط استفاده", exact: true }).click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("شرایط استفاده");
  }

  for (const theme of ["light", "dark"]) {
    await context.addCookies([{ name: "theme", value: theme, url: new URL(page.url()).origin }]);
    for (const route of ["/privacy", "/terms"]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.locator("html")).toHaveAttribute("lang", "fa");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole("link", { name: "بازگشت", exact: true }).focus();
      await expect(page.getByRole("link", { name: "بازگشت", exact: true })).toBeFocused();
      await page.screenshot({ path: test.info().outputPath(`${route.slice(1)}-${theme}.png`), fullPage: true });
    }
  }
});


test("privacy explains the temporary add state on mobile in both themes", async ({ page, context }, testInfo) => {
  for (const theme of ["light", "dark"]) {
    await context.addCookies([{ name: "theme", value: theme, url: String(testInfo.project.use.baseURL) }]);
    await page.goto("/privacy");
    await expect(page.getByText(/۳۰ دقیقه بی‌فعالیتی/)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await testInfo.attach(`privacy-${theme}`, {
      body: await page.screenshot({ path: testInfo.outputPath(`privacy-${theme}.png`), scale: "css", fullPage: true }),
      contentType: "image/png",
    });
  }
});
