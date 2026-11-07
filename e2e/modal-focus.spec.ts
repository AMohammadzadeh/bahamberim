import { expect, test, type Locator, type Page } from "@playwright/test";

async function signIn(page: Page, email: string) {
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
async function checkWrap(page: Page, first: Locator, last: Locator) {
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
}

test("profile sheet keeps keyboard focus and restores its opener on Escape, save and scrim", async ({ page }, info) => {
  await signIn(page, "focus-profile-197@example.com");
  await page.goto("/profile");
  const opener = page.getByRole("button", { name: /نام نمایشی/ });
  const dialog = page.getByRole("dialog", { name: "نام نمایشی" });
  const input = dialog.getByRole("textbox");
  const save = dialog.getByRole("button", { name: "ذخیره" });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
    await opener.click();
    await expect(input).toBeFocused();
    await checkWrap(page, input, save);
    // Even a script cannot focus the background while the modal is active.
    await opener.evaluate((element) => element.focus());
    await expect(input).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    await info.attach(`profile-${theme}`, { body: await page.screenshot(), contentType: "image/png" });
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
  await signIn(page, "focus-types-197@example.com");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("تمرکز نوع‌ها");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.waitForURL(/\/l\/[^/]+$/);
  await page.goto(`${new URL(page.url()).pathname}/types`);
  const edit = page.getByRole("button", { name: "ویرایش", exact: true }).first();
  const sheet = page.getByRole("dialog", { name: "ویرایش نوع" });
  await edit.click();
  await expect(sheet.getByRole("textbox")).toBeFocused();
  await checkWrap(page, sheet.getByRole("textbox"), sheet.getByRole("button", { name: "ذخیره" }));
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  await edit.click();
  await sheet.getByRole("textbox").fill("نوع آزمایشی");
  await sheet.getByRole("button", { name: "ذخیره" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(edit).toBeFocused();
  const remove = page.getByRole("button", { name: "حذف", exact: true }).first();
  await remove.click();
  const confirmation = page.getByRole("alertdialog", { name: "حذف نوع" });
  await checkWrap(page, confirmation.getByRole("button", { name: "حذف نوع" }), confirmation.getByRole("button", { name: "انصراف" }));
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
  await checkWrap(page, input, parent.getByRole("button", { name: "Toggle content" }));
  await parent.getByRole("button", { name: "Toggle content" }).click();
  await checkWrap(page, input, parent.getByRole("button", { name: "Added control" }));
  const childOpener = parent.getByRole("button", { name: "Open child" });
  await childOpener.click();
  const child = page.getByRole("dialog", { name: "Child", exact: true });
  await expect(child.getByRole("textbox")).toBeFocused();
  await checkWrap(page, child.getByRole("textbox"), child.getByRole("button", { name: "Save child" }));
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
  await checkWrap(page, confirm.getByRole("button", { name: "Cancel" }), confirm.getByRole("button", { name: "Confirm" }));
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  await expect(parent).toBeVisible();
  await expect(confirmOpener).toBeFocused();
  await page.keyboard.press("Escape");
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
});
