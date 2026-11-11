import { mkdir } from "node:fs/promises";
import { type Page, expect, test } from "./fixtures";
import { signIn } from "./sign-in";

// #248: the edit page's top row opens the pin screen, the move comes back to the edit page with the typing intact,
// and the new spot's address (fake search: پارک ملت → «ولیعصر، تهران») replaces the old one.
const OLD = { lat: 35.8048687, lng: 51.4766405, address: "موحد دانش", city: "تهران" };
const NEW = { latitude: 35.7596, longitude: 51.4046 };

/** «موقعیت من» until the map has moved there: a tap while the map is still settling is ignored (also on main). */
async function locateMe(page: Page) {
  await expect(async () => {
    await page.getByRole("button", { name: "موقعیت من" }).click();
    await expect(page.getByText("نزدیک ولیعصر")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}

test("moving a located place's pin from «ویرایش جا» keeps unsaved edits and updates the address", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(NEW);
  await signIn(page, "edit-pin@example.com", "علی");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("آزمایش جابه‌جایی پین");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[^/]+$/);
  const listPath = new URL(page.url()).pathname;
  await mkdir("tmp/248", { recursive: true });

  for (const theme of ["light", "dark"]) {
    const name = `کافهٔ آزمایشی ${theme}`;
    const query = new URLSearchParams({ method: "map", name, address: OLD.address, city: OLD.city, lat: String(OLD.lat), lng: String(OLD.lng) });
    await context.addCookies([{ name: "theme", value: theme, url: new URL(page.url()).origin }]);
    await page.goto(`${listPath}/add/form?${query}`);
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect(page.getByText("به لیست اضافه شد")).toBeVisible();
    const placePath = (await page.getByRole("link", { name: new RegExp(name) }).getAttribute("href")) ?? "";
    expect(placePath).toMatch(/^\/p\//);

    // ---------- at rest: the row is a link with a hidden name, and looks exactly as before ----------
    await page.goto(`${placePath}/edit`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const row = page.getByRole("link", { name: `تغییر موقعیت روی نقشه، ${name}` });
    await expect(row).toBeVisible();
    await expect(row).toContainText(`${OLD.address}، ${OLD.city}`);
    await expect(page.getByRole("link", { name: "تغییر", exact: true })).toHaveCount(0);
    const header = row.locator("xpath=..");
    const atRest = await header.screenshot();
    // the same row built the way it was before #248 (no link) must paint the same pixels
    await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>('a[href*="/location?from=edit"]')!;
      const parent = link.parentElement!;
      parent.append(...link.childNodes);
      link.remove();
      parent.dataset.unwrapped = "1";
    });
    expect(await page.locator("[data-unwrapped]").screenshot()).toEqual(atRest);
    await page.screenshot({ path: `tmp/248/edit-rest-${theme}.png` });

    // pressed: the standard fill while a finger (here the mouse) is down. Fresh page, and reloaded after, because
    // letting go away from the link starts a native link drag that would drop its URL into a field.
    await page.goto(`${placePath}/edit`);
    const box = (await row.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    expect(await row.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
    await page.screenshot({ path: `tmp/248/edit-pressed-${theme}.png` });
    await page.mouse.up();

    // ---------- typing that is not saved yet ----------
    await page.goto(`${placePath}/edit`);
    await page.locator("#place-name").fill(`${name} نو`);
    await page.locator("#place-note").fill(`یادداشت نگه‌داشته ${theme}`);
    await page.locator("#place-link").fill("https://example.com/menu");

    // keyboard: the row is the next stop after the back button
    await page.getByRole("link", { name: "بازگشت" }).focus();
    await page.keyboard.press("Tab");
    const pressed = page.getByRole("link", { name: `تغییر موقعیت روی نقشه، ${name} نو` });
    await expect(pressed).toBeFocused();

    // ---------- the back button returns to the edit page with the typing ----------
    await pressed.click();
    await expect(page).toHaveURL(new RegExp(`${placePath}/location\\?from=edit$`));
    await expect(page.getByRole("button", { name: "تأیید موقعیت" })).toBeEnabled({ timeout: 30_000 });
    await page.getByRole("link", { name: "بازگشت" }).click();
    await expect(page).toHaveURL(new RegExp(`${placePath}/edit$`));
    await expect(page.locator("#place-name")).toHaveValue(`${name} نو`);
    await expect(page.locator("#place-note")).toHaveValue(`یادداشت نگه‌داشته ${theme}`);

    // ---------- move the pin and save ----------
    await page.getByRole("link", { name: `تغییر موقعیت روی نقشه، ${name} نو` }).click();
    // opens on the current spot; the map is ready once it has reported that spot and its address
    await expect(page.getByText(`نزدیک ${OLD.address}`)).toBeVisible({ timeout: 30_000 });
    await locateMe(page);
    await page.screenshot({ path: `tmp/248/pin-from-edit-${theme}.png` });
    await page.getByRole("button", { name: "تأیید موقعیت" }).click();
    await expect(page).toHaveURL(new RegExp(`${placePath}/edit$`));
    await expect(page.getByText("موقعیت ذخیره شد")).toBeVisible();
    await expect(page.getByRole("link", { name: `تغییر موقعیت روی نقشه، ${name} نو` })).toContainText("ولیعصر، تهران");
    await expect(page.locator("#place-name")).toHaveValue(`${name} نو`);
    await expect(page.locator("#place-note")).toHaveValue(`یادداشت نگه‌داشته ${theme}`);
    await expect(page.locator("#place-link")).toHaveValue("https://example.com/menu");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `tmp/248/edit-after-move-${theme}.png` });

    // the saved place took the move; the typing is still only a draft until «ذخیرهٔ تغییرها»
    await page.getByRole("button", { name: "ذخیرهٔ تغییرها" }).click();
    await expect(page).toHaveURL(new RegExp(`${placePath}$`));
    await expect(page.getByRole("heading", { name: `${name} نو`, exact: true })).toBeVisible();
    await expect(page.getByText("ولیعصر، تهران")).toBeVisible();
    await expect(page.getByText(OLD.address)).toHaveCount(0);

    // a later visit does not bring the old typing back
    await page.goto(`${placePath}/edit`);
    await expect(page.locator("#place-name")).toHaveValue(`${name} نو`);
  }
});

test("a place with no spot gets the add row on «ویرایش جا», and the pin screen comes back to it", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(NEW);
  await signIn(page, "edit-pin-none@example.com", "علی");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("آزمایش بی‌موقعیت");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[^/]+$/);
  const listPath = new URL(page.url()).pathname;
  await page.goto(`${listPath}/add/form?${new URLSearchParams({ name: "جای بی‌نقشه" })}`);
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByText("به لیست اضافه شد")).toBeVisible();
  const placePath = (await page.getByRole("link", { name: /جای بی‌نقشه/ }).getAttribute("href")) ?? "";

  await page.goto(`${placePath}/edit`);
  await expect(page.getByText("موقعیت روی نقشه ثبت نشده")).toBeVisible();
  await page.locator("#place-note").fill("قبل از پین");
  await page.getByRole("link", { name: "افزودن موقعیت" }).click();
  await expect(page).toHaveURL(new RegExp(`${placePath}/location\\?from=edit$`));
  await expect(page.getByRole("button", { name: "تأیید موقعیت" })).toBeEnabled({ timeout: 30_000 });
  await locateMe(page);
  await page.getByRole("button", { name: "تأیید موقعیت" }).click();
  await expect(page).toHaveURL(new RegExp(`${placePath}/edit$`));
  await expect(page.getByRole("link", { name: "تغییر موقعیت روی نقشه، جای بی‌نقشه" })).toContainText("ولیعصر، تهران");
  await expect(page.locator("#place-note")).toHaveValue("قبل از پین");

  // the details page's own row still goes back to the details page
  await page.goto(placePath);
  await expect(page.getByText("موقعیت روی نقشه ثبت نشده")).toHaveCount(0);
});
