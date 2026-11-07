import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 844, height: 390 },
];

async function checkFrame({ page, gap, tabs }: { page: Page; gap: number; tabs: boolean }) {
  await expect(page.locator("main")).toHaveCSS("row-gap", `${gap}px`);
  await expect(page.locator("main")).toHaveCSS("padding-bottom", tabs ? "0px" : "28px");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const geometry = await page.evaluate(() => {
    const main = document.querySelector("main");
    const nav = document.querySelector('main nav[aria-label="لیست"], main nav[aria-label="بخش‌ها"]');
    if (!main) throw new Error("Missing screen");
    return {
      horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
      belowMain: document.documentElement.scrollHeight - (main.getBoundingClientRect().bottom + scrollY),
      navBottom: nav?.getBoundingClientRect().bottom,
      viewport: innerHeight,
      scrollHeight: document.documentElement.scrollHeight,
      navPadding: nav ? parseFloat(getComputedStyle(nav).paddingBottom) : 0,
    };
  });
  expect(geometry.horizontalOverflow).toBeLessThanOrEqual(1);
  expect(Math.abs(geometry.belowMain)).toBeLessThanOrEqual(1);
  if (tabs) {
    expect(geometry.navBottom).toBeDefined();
    expect(Math.abs((geometry.navBottom ?? 0) - geometry.viewport)).toBeLessThanOrEqual(1);
    expect(geometry.navPadding).toBeGreaterThanOrEqual(8);
  }
  return geometry;
}

test("Screen overrides preserve bottom navigation and allow content scrolling", async ({ page }, info) => {
  await page.goto("/signin");
  await checkFrame({ page, gap: 16, tabs: false });
  await page.locator("#email").fill("screen-spacing@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill("12345");
  await page.waitForURL(/onboarding\/name/);
  await expect(page.locator("main")).toHaveCSS("padding-top", "56px");
  await page.locator("#name").fill("آزمایش فاصله");
  await page.getByRole("button", { name: "ادامه" }).click();
  await page.waitForURL(/\/lists$/);

  async function matrix({ path, gap, fittingHeight = 844 }: { path: string; gap: number; fittingHeight?: number | null }) {
    for (const theme of ["light", "dark"]) {
      await page.context().addCookies([{ name: "theme", value: theme, domain: new URL(page.url()).hostname, path: "/" }]);
      for (const viewport of viewports) {
        await page.setViewportSize(viewport);
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const measured = await checkFrame({ page, gap, tabs: true });
        if (fittingHeight !== null && viewport.height >= fittingHeight) expect(measured.scrollHeight).toBe(viewport.height);
        if (viewport.width === 390) {
          await page.screenshot({ path: info.outputPath(`${path.replaceAll("/", "-")}-${theme}.png`), fullPage: false });
        }
      }
    }
  }

  await matrix({ path: "/lists", gap: 16 });
  await page.goto("/lists/new");
  await checkFrame({ page, gap: 16, tabs: false });
  await page.locator("#list-name").fill("فاصله‌های صفحه");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.waitForURL(/\/l\//);
  const listPath = new URL(page.url()).pathname;
  await matrix({ path: listPath, gap: 16 });
  await matrix({ path: "/lists", gap: 0 });
  // The support rows make profile content taller than 844px; it still fits at 932px.
  await matrix({ path: "/profile", gap: 8, fittingHeight: 932 });

  for (let i = 0; i < 8; i++) {
    await page.goto(`${listPath}/add/form?name=${encodeURIComponent(`جای شماره ${i}`)}`);
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await page.waitForURL(new RegExp(`${listPath}$`));
  }
  await matrix({ path: listPath, gap: 0, fittingHeight: null });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto(listPath);
  const geometry = await checkFrame({ page, gap: 0, tabs: true });
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.viewport + 200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.getByRole("heading", { name: "فاصله‌های صفحه" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.getByRole("link", { name: /جای شماره 7/ })).toBeVisible();

  for (const path of [`${listPath}/settings`, `${listPath}/visited`, "/profile/notifications"]) {
    await page.goto(path);
    await checkFrame({ page, gap: 0, tabs: false });
  }
});
