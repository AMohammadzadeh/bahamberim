import { createHmac } from "node:crypto";
import { test, expect } from "./fixtures";
import { signIn } from "./sign-in";

test("only a paired Instagram share suggests a map search, and only confirmation saves it", async ({ page }) => {
  await signIn(page, "instagram-import@example.com", "سارا");
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("کافه‌های تهران");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  const listUrl = page.url();
  await page.getByRole("link", { name: "اولین جا رو اضافه کن" }).click();
  await page.getByRole("button", { name: /از اینستاگرام اضافه کن/ }).click();
  const code = await page.locator("code").innerText();
  expect(code).toMatch(/^BB-[\w-]{14}$/);

  async function deliver(id: string, message: unknown) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const data = JSON.stringify({
      event_id: id, event_type: "messaging", account_id: "e2e-brand",
      data: { sender: { id: "fixture-sender" }, timestamp: Date.now(), message },
    });
    const signature = createHmac("sha256", "e2e-signing-only").update(timestamp + "." + data).digest("hex");
    const result = await page.request.post("/api/webhooks/boxapi", {
      data, headers: { "x-boxapi-timestamp": timestamp, "x-boxapi-signature": "sha256=" + signature },
    });
    expect(result.status()).toBe(200);
  }
  await deliver("pair", { text: code });
  const check = page.getByRole("button", { name: "بررسی پیام" });
  await check.click();
  await expect(page.getByText(/کد رسید/)).toBeVisible();
  await deliver("reel", { attachments: [
    { type: "ig_reel", payload: { title: "📍 کافه رستوران چیز فکتوری | تهران\n@private" } },
  ] });
  // A slow feedback endpoint must never serialize ahead of the map search.
  const signals: string[] = [];
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/instagram/feedback", async route => {
    const action = route.request().postDataJSON().action;
    signals.push(action);
    if (action === "shown") await held;
    await route.continue();
  });
  await check.click();
  await expect(page.locator("#venue-query")).toHaveValue("کافه رستوران چیز فکتوری");
  await expect(page.getByRole("list", { name: "نتیجه‌های جست‌وجو" })).toHaveCount(0);
  await page.locator("#venue-query").fill("پیدا نشد");
  await page.getByRole("button", { name: "جست‌وجو روی نقشه" }).click();
  await expect(page.getByRole("heading", { name: "جایی با این اسم پیدا نکردیم" })).toBeVisible();
  await expect(page.getByRole("link", { name: /دستی/ })).toHaveCount(0);
  release();
  if (process.env.INSTAGRAM_FEEDBACK !== "off") {
    await expect.poll(() => signals).toEqual(expect.arrayContaining(["shown", "map"]));
  }
  await page.getByLabel("جست‌وجوی جا").fill("چیز فکتوری");
  const match = page.getByRole("link", { name: /کافه رستوران چیز فکتوری/ });
  await expect(match).toBeVisible();
  await expect(page.getByRole("link", { name: /دستی/ })).toHaveCount(0);
  await match.click();
  await expect(page).toHaveURL(/\/add\/form\?/);
  expect(page.url()).not.toMatch(/attempt|proof|BB-|[a-f0-9]{32}/i);
  const save = page.getByRole("button", { name: "ذخیره", exact: true });
  await expect(save).toBeVisible();
  const before = await page.context().newPage();
  await before.goto(listUrl);
  await expect(before.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  await before.close();
  await save.click();
  await expect(page.getByText("به لیست اضافه شد")).toBeVisible();
  await expect(page.getByRole("link", { name: /کافه رستوران چیز فکتوری/ })).toHaveCount(1);
});
