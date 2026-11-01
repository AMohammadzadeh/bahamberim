import { type Browser, type BrowserContext, type Page, expect, test } from "@playwright/test";

const CODE = "12345";

/** Signs in with an email (mock mail: the code is always 12345) and picks a name for a new account. */
/** `startFrom` null means the browser is already on the sign-in screen (for example after tapping an invite). */
async function signIn(page: Page, email: string, name: string, startFrom: string | null = "/signin") {
  if (startFrom) await page.goto(startFrom);
  await page.locator("#email").fill(email);
  await page.getByRole("button", { name: "ارسال کد تأیید" }).click();
  await expect(page.getByRole("heading", { name: "کد رو از ایمیلت وارد کن" })).toBeVisible();
  await page.locator('input[aria-label="رقم ۱"]').fill(CODE);
  // the code is accepted by itself; wait for the page to leave the sign-in screens
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"));
  if (new URL(page.url()).pathname.startsWith("/onboarding/name")) {
    await page.locator("#name").fill(name);
    await page.getByRole("button", { name: "ادامه" }).click();
  }
}

async function newPerson(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...test.info().project.use, viewport: { width: 390, height: 844 } });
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

test("two people share a list: sign in, add places three ways, filter, pick, invite, permissions, visits, undo", async ({ browser, page }) => {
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
  await page.getByRole("link", { name: "شروع کنیم" }).click();
  await signIn(page, "ali@example.com", "علی");
  await expect(page.getByRole("heading", { name: "هنوز لیستی نداری" })).toBeVisible();

  await page.getByRole("link", { name: "ساخت اولین لیست" }).click();
  await page.locator("#list-name").fill("با سارا");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByRole("heading", { name: "هنوز جایی توی این لیست نیست" })).toBeVisible();
  const listUrl = page.url();
  const listId = listUrl.split("/l/")[1];
  await expect(page.getByRole("link", { name: "دعوت به لیست" })).toBeVisible();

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
  await page.getByRole("radio", { name: "بالا" }).click();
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
  // the map strip enlarges to a full-height map with the same pins
  await page.getByRole("link", { name: "نقشهٔ بزرگ" }).click();
  await expect(page.locator(".maplibregl-marker")).toHaveCount(3, { timeout: 30_000 });
  await page.getByRole("link", { name: "بستن نقشه" }).click();

  await page.getByRole("button", { name: "فیلترها" }).click();
  await page.getByRole("button", { name: "بالا", exact: true }).click();
  await page.getByRole("button", { name: /^نمایش/ }).click();
  await expect(page).toHaveURL(/priority=high/);
  await expect(page.getByRole("link", { name: /باروکال/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /فودینو/ })).toHaveCount(0);
  await page.getByRole("link", { name: "یکی برامون انتخاب کن" }).click();
  await expect(page.getByText("باروکال").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "بریم!" })).toBeVisible();

  // ---------- invite Sara ----------
  await page.goto(`/l/${listId}`);
  await page.getByRole("link", { name: "دعوت به لیست" }).click();
  await expect(page).toHaveURL(new RegExp(`/l/${listId}/invite\\?from=list$`));
  const inviteUrl = (await page.getByTestId("invite-url").textContent())?.trim() ?? "";
  expect(inviteUrl).toContain("/join/");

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

  const sara = await newPerson(browser);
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

  // ---------- Sara adds a place; Ali is emailed ----------
  await sara.page.goto(`/l/${listId}/add/form?name=${encodeURIComponent("پارک ملت")}`);
  await saveForm(sara.page);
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
  await page.getByRole("link", { name: "دعوت به لیست" }).click();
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
  await expect(page).toHaveURL(/\/invite$/);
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
  expect(preview.head).toContain('property="og:title" content="باهم بریم"');
  expect(preview.head).toContain("<title>باهم بریم</title>");
  expect(preview.head).toContain("/og.png");
  expect(preview.head).not.toContain("not-a-real-token-123");

  await page.goto("/l/some-other-id");
  await expect(page).toHaveURL(/\/signin/);
});
