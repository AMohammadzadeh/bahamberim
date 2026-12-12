import { test, expect, type Page } from "./fixtures";
import { signIn } from "./sign-in";

// Exercise the installed app's declared contract, including the actual navigation POST.
async function share(page: Page, fields: Record<string, string>) {
  const { share_target: target } = await (await page.request.get("/manifest.webmanifest")).json();
  expect(target).toMatchObject({ method: "POST", enctype: "application/x-www-form-urlencoded" });
  // A signed-in visit to / redirects to /lists and can interrupt the share navigation.
  await page.goto("/terms");
  await page.evaluate(({ target, fields }) => {
    const form = document.createElement("form");
    form.method = target.method;
    form.action = target.action;
    form.enctype = target.enctype;
    for (const [key, value] of Object.entries(fields)) {
      const field = document.createElement("input");
      field.name = target.params[key];
      field.type = "hidden";
      field.value = String(value);
      form.append(field);
    }
    document.body.append(form);
    form.submit();
  }, { target, fields });
  await page.waitForURL(/\/(signin|share)\?/);
}

test("Instagram share survives sign-in and first list creation, then saves a confirmed map result", async ({ page }) => {
  await share(page, { title: "کافه نادری", text: "https://instagram.com/reel/ABC12/?igsh=private" });
  expect(page.url()).not.toContain("private");
  await page.waitForURL(/\/signin\?/);
  await signIn(page, `share-first-${Date.now()}@example.com`, "سارا", null);
  await page.locator("#list-name").fill("تهران");
  await page.getByRole("button", { name: "ساخت لیست" }).click();
  await expect(page.getByLabel("اسم جا")).toHaveValue("کافه نادری");
  await page.getByRole("button", { name: "جست‌وجو روی نقشه" }).click();
  await page.getByRole("button", { name: /کافه نادری.*جمهوری/ }).click();
  await page.getByRole("button", { name: "ذخیره", exact: true }).click();
  await page.waitForURL(/\/l\/[^/]+$/);
  await page.reload();
  await page.getByText("کافه نادری", { exact: true }).first().click();
  await expect(page.locator('a[href="https://www.instagram.com/reel/ABC12/"]')).toBeVisible();
  await expect(page.getByText(/جمهوری/).first()).toBeVisible();
});

test("a link-only share waits for a name and a destination, with paste recovery for unsupported links", async ({ page }) => {
  await signIn(page, `share-manual-${Date.now()}@example.com`, "علی");
  await page.waitForURL(/\/lists$/);
  for (const name of ["با دوستان", "با دوستان", "با سارا"]) {
    await page.goto("/lists/new");
    await page.locator("#list-name").fill(name);
    await page.getByRole("button", { name: "ساخت لیست" }).click();
    await page.waitForURL(/\/l\/[^/]+$/);
  }
  const destination = page.url();
  await share(page, { url: "https://instagram.com/reel/OnlyLink/?igsh=abc" });
  await expect(page.getByLabel("اسم جا")).toHaveValue("");
  const save = page.getByRole("button", { name: "ذخیره", exact: true });
  await expect(save).toBeDisabled();
  await expect(page.locator("#shared-list option")).toHaveText([
    "لیست رو انتخاب کن", "۱. با دوستان · فقط تو", "۲. با دوستان · فقط تو", "با سارا",
  ]);
  await page.getByLabel("اسم جا").fill("پارک ملت");
  await expect(save).toBeDisabled();
  await page.getByLabel("لیست", { exact: true }).selectOption({ label: "با سارا" });
  await save.click();
  await expect(page).toHaveURL(destination);
  await expect(page.getByText("پارک ملت", { exact: true }).first()).toBeVisible();

  await share(page, { text: "https://instagram.com.example/reel/xyz" });
  await expect(page.getByText(/لینک ریلز یا پست اینستاگرام رو پیدا نکردیم/)).toBeVisible();
  await page.goto(destination + "/add");
  await page.getByRole("link", { name: /از اینستاگرام اضافه کن/ }).click();
  await page.getByLabel("لینک ریلز یا پست").fill("https://www.instagram.com/p/ABC/?igsh=secret");
  await page.getByRole("button", { name: "ادامه" }).click();
  await expect(page.locator("#shared-list option:checked")).toHaveText("با سارا");
  await expect(page.locator('a[href="https://www.instagram.com/p/ABC/"]')).toBeVisible();
  await page.goto(destination);
  await expect(page.getByText("پارک ملت", { exact: true })).toHaveCount(1);
});
