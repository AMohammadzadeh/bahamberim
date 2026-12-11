import { expect, test } from "./fixtures";
import { signIn } from "./sign-in";

test("the first actionable dashed seat explains itself once per list and device", async ({ browser, page, extraHTTPHeaders }, info) => {
  const hint = "دوست داری بری؟ روی دایرهٔ خط‌چین بزن.";
  await signIn(page, "hint-owner@example.com", "سارا");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("با علی");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[^/]+$/);
  const list = page.url();
  const names = ["باغ کتاب", "پل طبیعت", "بام تهران", "کافه نادری"];
  for (const [i, name] of names.entries()) {
    const params = new URLSearchParams({ name, method: "map", lat: String(35.72 + i / 100), lng: "51.41", city: "تهران", kind: i === 3 ? "cafe" : "sight" });
    await page.goto(`${list}/add/form?${params}`);
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByText(hint)).toHaveCount(0);
  await page.goto(list + "/invite");
  await expect(page.getByTestId("invite-url")).toContainText("/join/");
  const invite = await page.getByTestId("invite-url").innerText();
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ ...info.project.use, extraHTTPHeaders, reducedMotion: "reduce" });
    try {
      await context.addCookies([{ name: "theme", value: theme, url: new URL(list).origin }]);
      const member = await context.newPage();
      await member.goto(invite);
      await member.getByRole("link", { name: "ورود و پیوستن" }).click();
      await member.waitForURL(/\/signin/);
      await signIn(member, "hint-member@example.com", "علی", null);
      await expect(member).toHaveURL(list);
      const note = member.getByText(hint);
      await expect(note).toBeVisible();
      const last = member.getByRole("link", { name: names[0] });
      const row = member.getByRole("listitem").filter({ has: last });
      await expect(row).toBeInViewport({ ratio: 1 });
      const bar = member.getByRole("navigation", { name: "لیست" });
      await expect(bar).toBeInViewport();
      const bounds = await row.boundingBox();
      const nav = await bar.boundingBox();
      expect(bounds && nav && bounds.y + bounds.height <= nav.y + 1).toBe(true);
      await member.screenshot({ path: info.outputPath(`hint-${theme}.png`), scale: "css" });
      if (theme === "light") {
        await member.setViewportSize({ width: 320, height: 560 });
        await expect(note).toBeVisible();
        expect(await member.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await member.getByRole("button", { name: "بستن راهنما" }).press("Enter");
      } else {
        await member.getByRole("button", { name: "بریم: کافه نادری", exact: true }).click();
        await expect(member.getByRole("button", { name: "حتماً بریم: کافه نادری" })).toBeVisible();
      }
      await expect(note).toHaveCount(0);
      await member.reload();
      await expect(last).toBeVisible();
      await expect(note).toHaveCount(0);
    } finally {
      await context.close();
    }
  }
});
