import { type Browser, type BrowserContext, type BrowserContextOptions, type Page, expect, test } from "./fixtures";

import { signIn } from "./sign-in";

async function newPerson({ browser, extraHTTPHeaders }: { browser: Browser; extraHTTPHeaders: BrowserContextOptions["extraHTTPHeaders"] }): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...test.info().project.use, extraHTTPHeaders, viewport: { width: 390, height: 844 } });
  return { context, page: await context.newPage() };
}

/** The `<head>` Telegram's link preview bot gets for a link, and the response it came with. */
async function previewOf(page: Page, url: string) {
  const response = await page.request.get(url, { headers: { "user-agent": "TelegramBot (like TwitterBot)" } });
  const html = await response.text();
  return { response, head: html.slice(0, html.indexOf("</head>")) };
}

async function saveForm(page: Page) {
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByText("به لیست اضافه شد")).toBeVisible();
}

test("two people share a list: sign in, add places three ways, filter, pick, invite, permissions, visits, undo", async ({ browser, page, extraHTTPHeaders }) => {
  // Exercise the report-only policy through hydration, sign-in, search and real
  // MapLibre workers. A working screen alone would hide report-only violations.
  const cspViolations: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("CSP violation:")) cspViolations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(`CSP violation: ${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  // ---------- Ali signs up and makes a list ----------
  await page.goto("/");
  // Welcome has one action, the way in for new and returning people alike
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(1);
  await page.getByRole("link", { name: "شروع کنیم" }).click();
  await expect(page).toHaveURL(/\/signin/);
  await signIn(page, "ali@example.com", "علی");
  await expect(page.getByRole("heading", { name: "هنوز لیستی نداری" })).toBeVisible();
  // someone already signed in skips Welcome
  await page.goto("/");
  await expect(page).toHaveURL(/\/lists$/);

  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("با سارا");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  const listUrl = page.url();
  const listId = listUrl.split("/l/")[1];
  await expect(page.getByRole("link", { name: "دعوت به لیست" }).first()).toBeVisible();

  // ---------- add a place by search ----------
  await page.getByRole("link", { name: "اولین جا رو اضافه کن" }).click();
  await page.getByLabel("جست‌وجوی جا").fill("فودینو");
  await page.getByRole("link", { name: /گروه رستوران‌های فودینو/ }).click();
  // the search suggested a type: "restaurant" is preselected
  await expect(page.getByRole("button", { name: "رستوران", pressed: true })).toBeVisible();
  await saveForm(page);
  await expect(page.getByRole("link", { name: /گروه رستوران‌های فودینو/ })).toBeVisible();

  // ---------- add a place by pasting a map link ----------
  await page.goto(`/l/${listId}/add/link`);
  await page.locator("#map-link").fill("https://www.google.com/maps/place/x/@35.8048687,51.4766405,17z");
  await expect(page.getByText("موقعیت از لینک خونده شد")).toBeVisible();
  await page.locator("#map-name").fill("باروکال");
  await page.getByRole("button", { name: "ادامه" }).click();
  // the priority choice is gone from the place form (#240)
  await expect(page.getByText("اولویت")).toHaveCount(0);
  await saveForm(page);

  // ---------- a search with no result offers the other ways ----------
  await page.goto(`/l/${listId}/add`);
  await page.getByLabel("جست‌وجوی جا").fill("گریل چیز");
  await expect(page.getByRole("heading", { name: "جایی با این اسم پیدا نکردیم" })).toBeVisible();
  await expect(page.getByRole("link", { name: /روی نقشه پین بذار/ })).toBeVisible();

  // ---------- add a place by dropping a pin ----------
  await page.goto(`/l/${listId}/add/pin`);
  await page.getByLabel("اسم جا").fill("گریل چیز");
  await expect(page.getByRole("button", { name: "تأیید موقعیت" })).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: "تأیید موقعیت" }).click();
  await saveForm(page);

  // ---------- list, map, filters, pick ----------
  await expect(page.getByRole("link", { name: /باروکال/ })).toBeVisible();

  // navigation goes straight to the one option for this device, without hydration errors
  const placePath = (await page.getByRole("link", { name: /باروکال/ }).getAttribute("href")) ?? "";
  const googleLink = "https://www.google.com/maps/dir/?api=1&destination=35.804869,51.476641";
  const devices = [
    { userAgent: undefined, href: `geo:35.804869,51.476641?q=35.804869,51.476641(${encodeURIComponent("باروکال")})` },
    { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", href: googleLink },
    { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36", href: googleLink },
    { userAgent: "SomethingUnknown/1.0", href: googleLink },
  ];
  for (const { userAgent, href } of devices) {
    const context = await browser.newContext({
      ...test.info().project.use,
      extraHTTPHeaders,
      ...(userAgent ? { userAgent } : {}),
      storageState: await page.context().storageState(),
    });
    const device = await context.newPage();
    const hydrationErrors: string[] = [];
    device.on("console", (m) => {
      if (m.type() === "error" && /hydrat|#418|#423|#425/i.test(m.text())) hydrationErrors.push(m.text());
    });
    device.on("pageerror", (e) => {
      if (/hydrat|#418|#423|#425/i.test(e.message)) hydrationErrors.push(e.message);
    });
    await device.goto(placePath);
    await expect(device.getByRole("link", { name: "مسیریابی" })).toHaveAttribute("href", href);
    // the credit under the map is the only OpenStreetMap link left
    await expect(device.locator('a[href*="openstreetmap.org"]:not([href*="/copyright"])')).toHaveCount(0);
    await expect(device.getByText("باز کردن با…")).toHaveCount(0);
    // the visit sheet opens only once the page has hydrated, so any hydration error has been reported by now
    await device.getByRole("button", { name: "رفتیم", exact: true }).click();
    await expect(device.getByRole("button", { name: "ثبت بازدید", exact: true })).toBeVisible();
    expect(hydrationErrors).toEqual([]);
    await context.close();
  }

  // the map strip enlarges to a full-height map with the same pins
  await page.getByRole("link", { name: "نقشهٔ بزرگ" }).click();
  await expect(page.locator(".maplibregl-marker")).toHaveCount(3, { timeout: 30_000 });
  await page.getByRole("link", { name: "بستن نقشه" }).click();

  // an old bookmarked priority filter opens the list unfiltered (#240)
  await page.goto(`/l/${listId}?priority=high`);
  await expect(page.getByRole("link", { name: /فودینو/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /باروکال/ })).toBeVisible();

  await page.getByRole("button", { name: "فیلترها" }).click();
  await expect(page.getByRole("heading", { name: "اولویت" })).toHaveCount(0);
  await page.getByRole("button", { name: "بدون دسته‌بندی", exact: true }).click();
  await page.getByRole("button", { name: /^نمایش/ }).click();
  await expect(page).toHaveURL(/type=none/);
  await expect(page.getByRole("link", { name: /باروکال/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /فودینو/ })).toHaveCount(0);
  await page.getByRole("link", { name: "یکی انتخاب کن" }).click();
  await expect(page.getByRole("heading", { name: "یکی برامون انتخاب کن" })).toBeVisible();
  // the filter keeps the two places without a type; the pick is random between them, never the restaurant
  await expect(page.getByText("از بین ۲ جا با فیلتر")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /^(باروکال|گریل چیز)$/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /فودینو/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "بریم!" })).toBeVisible();

  // ---------- invite Sara ----------
  await page.goto(`/l/${listId}`);
  await page.getByRole("link", { name: "دعوت به لیست" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/l/${listId}/invite\\?from=list$`));
  const inviteUrl = (await page.getByTestId("invite-url").textContent())?.trim() ?? "";
  expect(inviteUrl).toContain("/join/");
  // someone at the same table scans the link; the old Telegram, Eitaa and SMS targets are gone
  await expect(page.getByRole("img", { name: "کد QR لینک دعوت" })).toBeVisible();
  await expect(page.getByRole("link", { name: "تلگرام" })).toHaveCount(0);

  // what a messenger sees: the list name and a shared image, never the token
  const preview = await previewOf(page, inviteUrl);
  expect(preview.response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(preview.head).toContain('property="og:title" content="دعوت به لیست «با سارا»"');
  expect(preview.head).toContain('name="robots" content="noindex, nofollow"');
  expect(preview.head).not.toContain("og:url");
  expect(preview.head).not.toContain(inviteUrl.split("/join/")[1]);
  const imageUrl = preview.head.match(/property="og:image" content="([^"]+)"/)?.[1] ?? "";
  expect(imageUrl).toContain("/og.png");
  const image = await page.request.get(imageUrl);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");

  const sara = await newPerson({ browser, extraHTTPHeaders });
  await sara.page.goto(inviteUrl);
  await expect(sara.page.getByRole("heading", { name: "علی تو رو دعوت کرده" })).toBeVisible();
  await sara.page.getByRole("link", { name: "ورود و پیوستن" }).click();
  await expect(sara.page).toHaveURL(/\/signin\?next=/);
  await signIn(sara.page, "sara@example.com", "سارا", null);
  await expect(sara.page).toHaveURL(new RegExp(`/l/${listId}`), { timeout: 30_000 });
  await expect(sara.page.getByRole("link", { name: /باروکال/ })).toBeVisible();
  // only the creator may invite by default, so Sara has settings but no share icon
  await expect(sara.page.getByRole("link", { name: "تنظیمات لیست و اعضا" })).toBeVisible();
  await expect(sara.page.getByRole("link", { name: "دعوت به لیست" })).toHaveCount(0);

  const hint = sara.page.getByText("دوست داری بری؟ روی دایرهٔ خط‌چین بزن.");
  await expect(hint).toBeVisible();

  // ---------- Sara adds a place; Ali is emailed ----------
  await sara.page.goto(`/l/${listId}/add/form?name=${encodeURIComponent("پارک ملت")}`);
  await saveForm(sara.page);
  await expect(sara.page.getByRole("link", { name: "پارک ملت" })).toBeVisible();
  await expect(hint).toHaveCount(0);
  await page.goto("/dev/emails");
  await expect(page.getByText("ali@example.com · place_added")).toBeVisible();
  await expect(page.getByText(/پارک ملت/).first()).toBeVisible();

  // ---------- Ali restricts who can add; Sara loses the button ----------
  await page.goto(`/l/${listId}/settings`);
  await page.getByRole("button", { name: /افزودن جا/ }).click();
  await page.getByRole("radio", { name: /فقط سازنده/ }).click();
  await expect(page.getByRole("button", { name: /افزودن جا.*فقط سازنده/ })).toBeVisible();
  await sara.page.goto(`/l/${listId}`);
  await expect(sara.page.getByRole("link", { name: "افزودن جا" })).toHaveCount(0);
  await sara.page.goto(`/l/${listId}/add`);
  await expect(sara.page).toHaveURL(new RegExp(`/l/${listId}$`));
  // and she cannot change the rules herself
  await sara.page.goto(`/l/${listId}/settings`);
  await expect(sara.page.getByText("فقط سازندهٔ لیست می‌تونه این‌ها رو عوض کنه")).toBeVisible();

  // ---------- Sara marks a place visited; it shows up in "we went" ----------
  await sara.page.goto(`/l/${listId}`);
  await sara.page.getByRole("link", { name: /پارک ملت/ }).click();
  // a place without coordinates has nowhere to navigate to
  await expect(sara.page.getByRole("button", { name: "رفتیم", exact: true })).toBeVisible();
  await expect(sara.page.getByRole("link", { name: "مسیریابی" })).toHaveCount(0);
  await sara.page.getByRole("button", { name: "رفتیم", exact: true }).click();
  // "other date" is a Persian-calendar picker: pick 1 Farvardin of this Persian year
  await sara.page.getByRole("button", { name: "تاریخ دیگه" }).click();
  await sara.page.getByLabel("ماه").selectOption("1");
  await sara.page.getByLabel("روز").selectOption("1");
  await sara.page.getByRole("button", { name: "4 ستاره" }).click();
  await sara.page.getByLabel("یادداشت").fill("قشنگ بود");
  await sara.page.getByRole("button", { name: "ثبت بازدید", exact: true }).click();
  await expect(sara.page.getByRole("button", { name: "دوباره هم بریم" })).toBeVisible();
  // the note shows on the place page (history rows show date and stars only, as designed)
  await expect(sara.page.getByText("قشنگ بود")).toBeVisible();
  await page.goto(`/l/${listId}/visited`);
  await expect(page.getByText("۱ جا رو با هم رفتیم")).toBeVisible();
  await expect(page.getByText("۱ فروردین")).toBeVisible();

  // ---------- Ali deletes a place and undoes it ----------
  await page.goto(`/l/${listId}`);
  await page.getByRole("link", { name: /گریل چیز/ }).click();
  await page.getByRole("button", { name: "حذف جا" }).first().click();
  await page.getByRole("button", { name: "حذف جا" }).last().click();
  await expect(page.getByText("«گریل چیز» حذف شد")).toBeVisible();
  await expect(page.getByRole("link", { name: /گریل چیز/ })).toHaveCount(0);
  await page.getByRole("button", { name: "برگردون" }).click();
  await expect(page.getByRole("link", { name: /گریل چیز/ })).toBeVisible();

  // ---------- Ali removes Sara; she loses access ----------
  await page.goto(`/l/${listId}/settings`);
  await page.getByRole("button", { name: "حذف از لیست" }).first().click();
  await page.getByRole("button", { name: "حذف از لیست" }).last().click();
  await expect(page.getByText("سارا", { exact: true })).toHaveCount(0);
  await sara.page.goto(`/l/${listId}`);
  await expect(sara.page.getByRole("heading", { name: "این صفحه پیدا نشد" })).toBeVisible();
  await expect(sara.page.getByText("باروکال")).toHaveCount(0);

  // ---------- sign out ----------
  await page.goto("/profile");
  // #193: Telegram support and channel rows; the footer does not repeat support here
  for (const [name, href] of [
    ["پیام به پشتیبانی", "https://t.me/bahamberim_support_bot"],
    ["کانال با هم بریم", "https://t.me/bahamberimapp"],
  ]) {
    const row = page.getByRole("link", { name });
    await expect(row).toHaveAttribute("href", href);
    await expect(row).toHaveAttribute("target", "_blank");
    await expect(row).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(page.getByRole("link", { name: "پشتیبانی", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await expect(page.getByRole("link", { name: "شروع کنیم" })).toBeVisible();
  await page.goto("/lists");
  await expect(page).toHaveURL(/\/signin/);

  expect(cspViolations).toEqual([]);
  await sara.context.close();
});

test("back from the invite page returns to where the person came from", async ({ page }) => {
  await signIn(page, "back@example.com", "نیما");
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("برگشت");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  const listPath = new URL(page.url()).pathname;
  const back = page.getByRole("link", { name: "بازگشت" });

  // from the list, and still after cancelling and making a new link
  await page.getByRole("link", { name: "دعوت به لیست" }).first().click();
  await page.getByRole("button", { name: "لغو لینک" }).click();
  await expect(page).toHaveURL(/cancelled=1&from=list$/);
  await page.getByRole("button", { name: "ساخت لینک دعوت" }).click();
  await expect(page).toHaveURL(/\/invite\?from=list$/);
  await expect(page.getByTestId("invite-url")).toContainText("/join/");
  await back.click();
  await expect(page).toHaveURL(new RegExp(`${listPath}$`));

  // from settings
  await page.getByRole("link", { name: "تنظیمات لیست و اعضا" }).click();
  await page.getByText("دعوت عضو جدید").click();
  await expect(page).toHaveURL(/\/invite\?from=settings$/);
  await back.click();
  await expect(page).toHaveURL(new RegExp(`${listPath}/settings$`));
});

test("a wrong code is refused and an unknown invite link says so", async ({ page }) => {
  await page.goto("/signin");
  await page.locator("#email").fill("wrong@example.com");
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await page.locator('input[aria-label="رقم ۱"]').fill("00000");
  await expect(page.getByText("کد درست نیست")).toBeVisible();

  await page.goto("/join/not-a-real-token-123");
  await expect(page.getByRole("heading", { name: "این لینک دعوت دیگه معتبر نیست" })).toBeVisible();
  const preview = await previewOf(page, "/join/not-a-real-token-123");
  expect(preview.head).toContain('property="og:title" content="با هم بریم"');
  expect(preview.head).toContain("<title>با هم بریم</title>");
  expect(preview.head).toContain("/og.png");
  expect(preview.head).not.toContain("not-a-real-token-123");

  await page.goto("/l/some-other-id");
  await expect(page).toHaveURL(/\/signin/);
});

test("category labels and controls fit narrow phones in both themes", async ({ page, context }, testInfo) => {
  await signIn(page, "types-width@example.com", "آزما");
  await page.goto("/lists/new");
  await page.locator("#list-name").fill("آزمون دسته‌بندی‌ها");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page).toHaveURL(/\/l\/[^/]+$/);
  const listUrl = page.url();

  // The account shortcut and list settings must reach the same category manager.
  await page.goto("/profile");
  await page.getByRole("link", { name: /دسته‌بندی‌ها/ }).click();
  await expect(page).toHaveURL(`${listUrl}/types`);
  await page.goto(`${listUrl}/settings`);
  await page.getByRole("link", { name: /دسته‌بندی‌ها/ }).click();

  await expect(page).toHaveURL(`${listUrl}/types`);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ["light", "dark"]) {
      await context.addCookies([{ name: "theme", value: theme, url: listUrl }]);
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      for (const name of ["رستوران", "کافه", "دیدنی"]) {
        const label = page.getByText(name, { exact: true });
        await expect(label).toBeVisible();
        expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      const rows = page.getByRole("button", { name: /^ویرایش «/ });
      await expect(rows).toHaveCount(3);
      for (const row of await rows.all()) {
        expect(await row.evaluate((el) => el.parentElement?.getBoundingClientRect().height)).toBe(76);
      }
      // Each row has its own grey delete icon and a drag handle; no word-labelled delete in the row.
      await expect(page.getByRole("button", { name: /^حذف «/ })).toHaveCount(3);
      await expect(page.getByRole("button", { name: /^جابه‌جایی «/ })).toHaveCount(3);
      await expect(page.getByRole("button", { name: "حذف", exact: true })).toHaveCount(0);
      for (const name of [/^ویرایش «/, /^حذف «/, /^جابه‌جایی «/]) {
        for (const button of await page.getByRole("button", { name }).all()) {
          const box = await button.boundingBox();
          expect(box?.width).toBeGreaterThanOrEqual(44);
          expect(box?.height).toBeGreaterThanOrEqual(44);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await testInfo.attach(`types-${width}-${theme}`, {
        body: await page.screenshot({ path: testInfo.outputPath(`types-${width}-${theme}.png`), scale: "css", fullPage: true }),
        contentType: "image/png",
      });
    }
  }

  await page.setViewportSize({ width: 320, height: 844 });
  const order = page.getByText(/^(رستوران|کافه|دیدنی)$/);
  // Keyboard: focus the handle once; each arrow press moves the row one place, and focus survives the
  // save, so the second press (keyboard only, no refocus) moves it again.
  const restaurantHandle = page.getByRole("button", { name: "جابه‌جایی «رستوران»" });
  await restaurantHandle.focus();
  await page.keyboard.press("ArrowDown");
  await expect(order).toHaveText(["کافه", "رستوران", "دیدنی"]);
  await expect(restaurantHandle).not.toHaveAttribute("aria-disabled", "true");
  await expect(restaurantHandle).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(order).toHaveText(["کافه", "دیدنی", "رستوران"]);
  await expect(restaurantHandle).not.toHaveAttribute("aria-disabled", "true");
  await page.reload();
  await expect(order).toHaveText(["کافه", "دیدنی", "رستوران"]);
  // Pointer: dragging the last row up two rows puts it first. Under reduced motion the rows that
  // step aside do not animate.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const handle = page.getByRole("button", { name: "جابه‌جایی «رستوران»" });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 152, { steps: 8 });
  const durations = await page.locator("[data-type-row]").evaluateAll((rows) => rows.map((r) => getComputedStyle(r).transitionDuration));
  expect(durations.every((d) => d.split(",").every((x) => parseFloat(x) === 0))).toBe(true);
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: null });
  await expect(order).toHaveText(["رستوران", "کافه", "دیدنی"]);
  await page.reload();
  await expect(order).toHaveText(["رستوران", "کافه", "دیدنی"]);

  // The edit sheet only renames; a maximum-length mixed label still fits.
  await page.getByRole("button", { name: "ویرایش «کافه»" }).click();
  const editSheet = page.getByRole("dialog", { name: "ویرایش" });
  await expect(editSheet.getByRole("textbox", { name: "اسم دسته‌بندی" })).toHaveValue("کافه");
  await expect(editSheet.getByRole("button", { name: /حذف/ })).toHaveCount(0);
  for (const longName of ["رستوران‌ها و کافه‌های آخر هفته", "کافه و رستوران ABCDEFGHIJKLMNO"]) {
    await page.getByRole("textbox", { name: "اسم دسته‌بندی" }).fill(longName);
    await page.getByRole("button", { name: "ذخیره", exact: true }).click();
    await expect(page.getByText(longName, { exact: true })).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await context.addCookies([{ name: "theme", value: theme, url: listUrl }]);
      await page.reload();
      await expect(page.getByText(longName, { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.getByRole("button", { name: `ویرایش «${longName}»` }).click();
    await expect(page.getByRole("textbox", { name: "اسم دسته‌بندی" })).toHaveValue(longName);
  }
  await page.getByRole("textbox", { name: "اسم دسته‌بندی" }).fill("کافه");
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByText("کافه", { exact: true })).toBeVisible();

  // Delete starts from the row's trash icon and always confirms.
  await page.getByRole("button", { name: "حذف «دیدنی»" }).click();
  await expect(page.getByRole("alertdialog", { name: "حذف دسته‌بندی" })).toContainText("دیدنی");
  await page.getByRole("button", { name: "انصراف", exact: true }).click();
  await expect(page.getByText("دیدنی", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "حذف «دیدنی»" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
  await expect(page.getByText("دیدنی", { exact: true })).toHaveCount(0);
});

test("only completed sharing and observed departures enter the funnel", async ({ page }) => {
  const events: { type: string; method?: string; source?: string }[] = [];
  page.on("request", request => {
    if (request.url().endsWith("/api/product-events/interaction")) {
      expect(request.headers().referer).toBe(new URL(request.url()).origin + "/");
      events.push(request.postDataJSON());
    }
  });
  await signIn(page, "actions@example.com", "نیما");
  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("آزمایش");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await page.getByText("اولین جا رو اضافه کن").waitFor();
  const list = new URL(page.url()).pathname;
  await page.goto(list + "/invite");
  await expect.poll(() => events.some(e => e.method === "qr_shown")).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: async () => { throw new DOMException("", "AbortError"); } });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
  });
  const share = page.getByRole("button", { name: "اشتراک‌گذاری لینک" });
  await share.click();
  await page.getByRole("button", { name: "کپی لینک" }).click();
  await expect.poll(() => events.some(e => e.method === "copy")).toBe(true);
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: async () => {} }));
  await share.click();
  await expect.poll(() => events.filter(e => e.method === "share_sheet")).toHaveLength(1);
  expect(events.filter(e => e.type === "invite_page_opened").map(e => e.source)).toEqual(["other"]);
  await page.goto(list + "/add");
  await expect.poll(() => events.some(e => e.type === "add_opened")).toBe(true);
  await page.goto(list);
  await expect.poll(() => events.filter(e => e.type === "add_abandoned")).toHaveLength(1);
  await page.goto(list + "/add/form?name=test");
  await page.locator("#place-link").fill("invalid");
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await expect(page.getByText("لینک باید با http یا https شروع بشه")).toBeVisible();
  await page.reload();
  await expect(page.locator("#place-name")).toHaveValue("test");
  await expect.poll(() => events.filter(e => e.type === "add_opened")).toHaveLength(2);
  await saveForm(page);
  await expect(page).toHaveURL(new RegExp(list + "$"));
  expect(events.filter(e => e.type === "add_opened")).toHaveLength(2);
  expect(events.filter(e => e.type === "add_abandoned")).toHaveLength(1);
});
