import { expect, test, type Locator, type Page } from "./fixtures";

async function signIn({ page, email }: { page: Page; email: string }) {
  await page.goto("/signin");
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.getByLabel("رقم ۱").fill("12345");
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  if (new URL(page.url()).pathname.startsWith("/onboarding/name")) {
    await page.locator("#name").fill("تست تمرکز");
    await page.getByRole("button", { name: "ادامه" }).click();
  }
}

/** Exercise both ends using real keys, rather than dispatching synthetic keyboard events. */
async function checkWrap({ page, first, last }: { page: Page; first: Locator; last: Locator }) {
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
}

test("profile sheet keeps keyboard focus and restores its opener on Escape, save and scrim", async ({ page }, info) => {
  await signIn({ page, email: "focus-profile-197@example.com" });
  await page.goto("/profile");
  const opener = page.getByRole("button", { name: /نام نمایشی/ });
  const dialog = page.getByRole("dialog", { name: "نام نمایشی" });
  const input = dialog.getByRole("textbox");
  const save = dialog.getByRole("button", { name: "ذخیره" });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
    await opener.click();
    await expect(input).toBeFocused();
    await checkWrap({ page, first: input, last: save });
    expect(await input.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
    expect(await input.evaluate((element) => {
      const style = getComputedStyle(element);
      return style.borderTopColor !== style.backgroundColor && parseFloat(style.borderTopWidth) > 0;
    })).toBe(true);
    // Even a script cannot focus the background while the modal is active.
    await opener.evaluate((element) => element.focus());
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    const screenshot = info.outputPath(`profile-${theme}.png`);
    await page.screenshot({ path: screenshot, animations: "disabled" });
    await info.attach(`profile-${theme}`, { path: screenshot, contentType: "image/png" });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
  await opener.click();
  await input.fill("نام ذخیره شده");
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(opener).toContainText("نام ذخیره شده");
  await opener.click();
  await input.fill("");
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused(); // disabled Save is not a tab stop
  await dialog.getByRole("button", { name: "بستن", exact: true }).click({ position: { x: 10, y: 10 } });
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("category edit and confirmation dialogs restore focus after save and cancel", async ({ page }) => {
  await signIn({ page, email: "focus-types-197@example.com" });
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("تمرکز نوع‌ها");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.waitForURL(/\/l\/[^/]+$/);
  await page.goto(`${new URL(page.url()).pathname}/types`);
  const edit = page.getByRole("button", { name: /^ویرایش «/ }).first();
  const sheet = page.getByRole("dialog", { name: "ویرایش" });
  await edit.click();
  await expect(sheet.getByRole("textbox")).toBeFocused();
  await checkWrap({ page, first: sheet.getByRole("textbox"), last: sheet.getByRole("button", { name: "ذخیره" }) });
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  await edit.click();
  await sheet.getByRole("textbox").fill("نوع آزمایشی");
  await sheet.getByRole("button", { name: "ذخیره" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(edit).toBeFocused();
  const remove = page.getByRole("button", { name: /^حذف «/ }).first();
  await remove.click();
  const confirmation = page.getByRole("alertdialog", { name: "حذف دسته‌بندی" });
  await checkWrap({ page, first: confirmation.getByRole("button", { name: "حذف", exact: true }), last: confirmation.getByRole("button", { name: "انصراف" }) });
  await confirmation.getByRole("button", { name: "انصراف" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(remove).toBeFocused();
});

test("nested shared sheets isolate the top modal, retain scrolling lock and handle changing controls", async ({ page }) => {
  await page.goto("/dev/modal-fixture");
  const opener = page.getByRole("button", { name: "Open parent", exact: true });
  await opener.click();
  const parent = page.getByRole("dialog", { name: "Parent", exact: true });
  const input = parent.getByRole("textbox", { name: "Parent input" });
  await expect(input).toBeFocused();
  const panel = parent.locator(":scope > div > div").first();
  await panel.hover();
  await page.mouse.wheel(0, 400);
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await checkWrap({ page, first: input, last: parent.getByRole("button", { name: "Toggle content" }) });
  await parent.getByRole("button", { name: "Toggle content" }).click();
  await checkWrap({ page, first: input, last: parent.getByRole("button", { name: "Added control" }) });
  const childOpener = parent.getByRole("button", { name: "Open child" });
  await childOpener.click();
  const child = page.getByRole("dialog", { name: "Child", exact: true });
  await expect(child.getByRole("textbox")).toBeFocused();
  await checkWrap({ page, first: child.getByRole("textbox"), last: child.getByRole("button", { name: "Save child" }) });
  await input.evaluate((element) => element.focus());
  await expect(child.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(child).toHaveCount(0);
  await expect(parent).toBeVisible();
  await expect(childOpener).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await childOpener.click();
  await child.getByRole("button", { name: "Save child" }).click();
  await expect(childOpener).toBeFocused();

  const confirmOpener = parent.getByRole("button", { name: "Open confirmation" });
  await confirmOpener.click();
  const confirm = page.getByRole("alertdialog", { name: "Confirmation" });
  await checkWrap({ page, first: confirm.getByRole("button", { name: "Cancel" }), last: confirm.getByRole("button", { name: "Confirm" }) });
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(parent).toBeVisible();
  await expect(confirmOpener).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(parent).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await opener.click();
  await childOpener.click();
  await child.getByRole("button", { name: "Close all" }).click();
  await expect(parent).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await page.getByRole("button", { name: "Open empty" }).click();
  const empty = page.getByRole("dialog", { name: "Empty" });
  for (const key of ["Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    await expect(empty).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open empty" })).toBeFocused();

  const background = page.getByRole("button", { name: "Background action" });
  const box = await background.boundingBox();
  expect(box).not.toBeNull();
  await opener.click();
  if (!box) throw new Error("Background control has no pointer target");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(parent).toHaveCount(0);
  await expect(background).toHaveText("0");
});

test("a short screen scrolls a sheet's body instead of shrinking its controls, and its footer stays in view (#236)", async ({ page }) => {
  await page.goto("/dev/modal-fixture");
  const opener = page.getByRole("button", { name: "Open form", exact: true });
  const sheet = page.getByRole("dialog", { name: "Form", exact: true });
  const note = sheet.getByRole("textbox", { name: "Form note" });
  const save = sheet.getByRole("button", { name: "Save form" });
  await page.setViewportSize({ width: 390, height: 844 });
  await opener.click();
  const designed = await note.evaluate((element) => element.getBoundingClientRect().height);
  await page.keyboard.press("Escape");
  for (const size of [{ width: 844, height: 390 }, { width: 320, height: 568 }, { width: 390, height: 568 }]) {
    await page.setViewportSize(size);
    await opener.click();
    await expect(save).toBeInViewport({ ratio: 1 });
    expect(await save.evaluate((element) => element.getBoundingClientRect().height)).toBe(50);
    expect(await note.evaluate((element) => element.getBoundingClientRect().height)).toBe(designed);
    const body = sheet.locator(":scope > div > div").first();
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    await checkWrap({ page, first: note, last: save });
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});
