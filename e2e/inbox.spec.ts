import { createHmac } from "node:crypto";
import { test, expect } from "./fixtures";
import { signIn } from "./sign-in";

test("one pairing, private shares, undo, and one ordinary venue for a public list member", async ({ page, browser, baseURL }, info) => {
  const host = new URL(baseURL!);
  host.port = String(Number(host.port) + 100);
  const url = host.origin;
  await signIn(page, "inbox@example.com", "سارا", url + "/signin");
  await page.getByRole("link", { name: "حساب", exact: true }).click();
  await page.getByRole("button", { name: /اینستاگرام/ }).click();
  const code = await page.locator("code").innerText();
  const send = async (id: string, message: unknown) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const data = JSON.stringify({ event_id: id, event_type: "messaging", account_id: "e2e-brand",
      data: { sender: { id: "pilot" }, timestamp: Date.now(), message } });
    const signature = createHmac("sha256", "e2e-signing-only").update(timestamp + "." + data).digest("hex");
    const result = await page.request.post(url + "/api/webhooks/boxapi", {
      data, headers: { "x-boxapi-timestamp": timestamp, "x-boxapi-signature": "sha256=" + signature },
    });
    expect(result.status()).toBe(200);
  };
  await send("pair", { text: code });
  await send("share", { attachments: [
    { type: "ig_reel", payload: { title: "📍 کافه نادری", url: "https://instagram.com/reel/fixture/" } },
    { type: "ig_post", payload: { url: "https://instagram.com/p/second/" } },
  ] });
  await page.goto(url + "/inbox");
  await expect(page.getByText("پیدا کردن جا")).toBeVisible();
  await expect(page.getByText(/جمهوری/)).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.context().addCookies([{ name: "theme", value: colorScheme, url }]);
    await page.reload();
    await expect(page.getByText(/جمهوری/)).toBeVisible();
    const cover = page.getByRole("button", {name:/کافه نارنج/}).locator("img");
    await expect(cover).toBeVisible();
    expect(await cover.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.naturalWidth > 0 && img.getBoundingClientRect().width > 0;
    })).toBe(true);
    await page.screenshot({path: info.outputPath("inbox-" + colorScheme + ".png")});
  }
  await page.getByRole("button", {name: /پیدا کردن جا/}).click();
  await page.getByLabel("نام جا", {exact: true}).fill("پارک ملت");
  await page.getByRole("button", {name: "جست‌وجو روی نقشه"}).click();
  await page.getByRole("button", {name: /پارک ملت/}).click();
  await expect(page.getByText("پارک ملت")).toBeVisible();
  await page.getByRole("button", {name: "انتخاب", exact: true}).click();
  await page.getByRole("button", { name: /کافه نادری/ }).click();
  await page.getByRole("button", { name: "انتقال", exact: true }).click();
  await expect(page.getByText(/لینک و پیش‌نمایش موجود رو هم می‌بینن/)).toBeVisible();
  await page.screenshot({ scale: "css", path: info.outputPath("move.png"), animations: "disabled" });
  await page.getByRole("button", { name: /کافه‌گردی/ }).click();
  await expect(page.getByText("کافه نادری")).toHaveCount(0);
  await page.getByRole("button", { name: "برگردون" }).click();
  await page.getByRole("button", { name: /کافه نادری/ }).click();
  await page.getByRole("button", { name: "کپی", exact: true }).click();
  await expect(page.getByText(/لینک و پیش‌نمایش موجود رو هم می‌بینن/)).toBeVisible();
  await page.getByRole("button", { name: /کافه‌گردی/ }).click();
  await expect(page.getByRole("status")).toContainText("کپی شد");
  await page.getByRole("link", { name: "لیست‌ها", exact: true }).click();
  await page.getByRole("link", { name: /کافه‌گردی/ }).click();
  await expect(page.getByLabel("از اینستاگرام")).toBeVisible();
  const list = page.url();
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(other, "public@example.com", "علی", url + "/signin");
  await expect(other.getByRole("link", { name: "ورودی" })).toHaveCount(0);
  await other.goto(url + "/inbox");
  await expect(other.getByText("کافه نادری")).toHaveCount(0);
  await other.goto(list);
  await expect(other.getByLabel("از اینستاگرام")).toHaveCount(0);
  await other.getByRole("link", { name: /کافه نادری/ }).first().click();
  await expect(other.getByRole("heading", { name: "کافه نادری" })).toBeVisible();
  await expect(other.locator('a[href*="instagram.com"]')).toHaveCount(0);
  await expect(other.getByRole("button", {name:"انتقال"})).toHaveCount(0);
  await other.close();
});
