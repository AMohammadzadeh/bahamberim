import { expect, test } from "./fixtures";
import { signIn } from "./sign-in";

test("the same place survives edition changes and stays on Current for a restricted peer", async ({ page, browser, extraHTTPHeaders }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signIn(page, "trial@example.com", "سارا");
  const shared = page.getByRole("link", { name: /سفر شیراز/ });
  await expect(shared).toHaveCSS("display", "flex");
  await expect(shared.locator("span[aria-hidden]").first()).toHaveCSS("width", "12px");
  await shared.click();
  await page.waitForURL(/\/l\/[\w-]+$/);
  const list = page.url();
  const add = page.getByRole("link", { name: "افزودن جا" });
  await expect(add).toHaveCSS("width", "48px");
  await add.click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(page.getByRole("searchbox")).not.toBeFocused();
  await page.getByRole("link", { name: "ثبت دستی" }).click();
  await page.locator("#place-name").fill("کافه حافظ");
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  const place = page.getByRole("link", { name: "کافه حافظ" });
  await place.click();
  await page.waitForURL(/\/p\/[\w-]+$/);
  const detail = page.url();
  const join = page.getByRole("button", { name: "بریم", exact: true });
  // Existing product behavior records ordinary interest for the person who saves a place.
  await page.getByRole("button", { name: "برداشتن رأی" }).click();
  await join.click();
  const star = page.getByRole("button", { name: "حتماً بریم", exact: true });
  await star.click();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.getByRole("link", { name: "بازگشت" }).click();
  await page.getByRole("button", { name: /رأی‌های کافه حافظ/ }).click();
  await expect(page.getByRole("dialog").getByText("حتماً بریم")).toBeVisible();
  await page.keyboard.press("Escape");

  const context = await browser.newContext({ ...test.info().project.use, extraHTTPHeaders });
  try {
    const peer = await context.newPage();
    await signIn(peer, "trial-peer@example.com", "علی");
    await peer.goto(list);
    await expect(peer.getByRole("link", { name: "کافه حافظ" })).toHaveAttribute("href", new URL(detail).pathname);
    await expect(peer.getByRole("link", { name: "افزودن جا" })).toHaveCount(0);
    await peer.goto(list + "/add");
    await expect(peer).toHaveURL(list);
    await peer.goto("/profile");
    await expect(peer.getByText("طراحی برنامه")).toHaveCount(0);
  } finally {
    await context.close();
  }

  await page.goto("/profile");
  await page.getByRole("button", { name: "بازگشت به طراحی قبلی" }).click();
  const restore = page.getByRole("button", { name: "امتحان طراحی جدید" });
  await expect(restore).toBeVisible();
  await page.goto(detail);
  const update = page.waitForResponse((response) => response.url() === detail && response.request().method() === "POST");
  await page.getByRole("button", { name: /برداشتن بریم/ }).click();
  await update;
  await page.goto("/profile");
  await restore.click();
  await expect(page.getByRole("button", { name: "بازگشت به طراحی قبلی" })).toBeVisible();
  await page.goto(detail);
  await expect(join).toHaveAttribute("aria-pressed", "false");
  await page.goto(list);
  await expect(place).toHaveCount(1);
  await expect(page.getByRole("button", { name: /رأی‌های کافه حافظ/ })).toHaveCount(0);
});
test("name-only creation retains defaults and solo strong interest is reversible", async ({ page }) => {
  await signIn(page, "trial@example.com", "سارا");
  await page.getByRole("link", { name: "لیست جدید" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("#list-name")).toBeFocused();
  await expect(dialog.getByText("دسته‌بندی‌ها")).toHaveCount(0);
  await dialog.locator("#list-name").fill("تعطیلات");
  await dialog.getByRole("button", { name: "ساخت لیست" }).click();
  await page.getByRole("link", { name: "افزودن جا" }).click();
  await dialog.getByRole("link", { name: "ثبت دستی" }).click();
  for (const name of ["رستوران", "کافه", "دیدنی"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await page.locator("#place-name").fill("باغ ارم");
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await page.getByRole("link", { name: "باغ ارم" }).click();
  const strong = page.getByRole("button", { name: "حتماً بریم", exact: true });
  await expect(strong).toHaveAttribute("aria-pressed", "false");
  await strong.click();
  const withdraw = page.getByRole("button", { name: "برداشتن رأی" });
  await expect(withdraw).toBeEnabled();
  await page.reload();
  await withdraw.click();
  await expect(strong).toBeEnabled();
  await page.reload();
  await expect(strong).toHaveAttribute("aria-pressed", "false");
});

test("copy-only member can undo a successful copy without dismissing a menu", async ({ page, baseURL }) => {
  // Only the second server has the Inbox pilot that grants access to Copy.
  const host = new URL(baseURL!);
  host.port = String(Number(host.port) + 100);
  await signIn(page, "copy-trial@example.com", "نیلوفر", host.origin + "/signin");
  const target = await page.getByRole("link", { name: /جاهای من/ }).getAttribute("href");
  await page.getByRole("link", { name: /گروه سفر/ }).click();
  await page.getByRole("link", { name: "خانه هنرمندان" }).click();
  await page.getByRole("button", { name: "گزینه‌های بیشتر" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu.getByText(/ویرایش|حذف جا|انتقال/)).toHaveCount(0);
  await menu.getByRole("button", { name: "کپی", exact: true }).click();
  await page.getByRole("button", { name: /جاهای من/ }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0, { timeout: 4000 });
  const notice = page.getByRole("status").filter({ hasText: "کپی شد" });
  await expect(notice).toBeVisible();
  const undo = page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
  await notice.getByRole("button", { name: "برگردون" }).click();
  await undo;
  await expect(page.getByRole("heading", { name: "خانه هنرمندان" })).toBeVisible();
  await page.goto(new URL(target!, host).href);
  await expect(page.getByText("هنوز جایی توی این لیست نیست")).toBeVisible();
});
