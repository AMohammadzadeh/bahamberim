import { type CDPSession, type Page, expect, test } from "@playwright/test";

/**
 * What public/sw.js does with a phone notification, without a phone or a push service: Chromium's
 * DevTools protocol hands the service worker a push message (as DevTools' "Push" button does), and the
 * notifications it shows are read back. Tapping a notification cannot be simulated here; that step
 * stays in the manual test (docs/phone-notifications.md).
 */

async function registerServiceWorker(page: Page): Promise<{ cdp: CDPSession; registrationId: string; origin: string }> {
  const cdp = await page.context().newCDPSession(page);
  const origin = new URL(page.url()).origin;
  const registered = new Promise<string>((resolve) => {
    cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
      const reg = registrations.find((r) => r.scopeURL === `${origin}/` && !r.isDeleted);
      if (reg) resolve(reg.registrationId);
    });
  });
  await cdp.send("ServiceWorker.enable");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    await navigator.serviceWorker.ready;
  });
  return { cdp, registrationId: await registered, origin };
}

/** The notifications the service worker is showing, with the fields sw.js sets. */
function shownNotifications(page: Page) {
  return page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return (await reg.getNotifications()).map((n) => ({ title: n.title, body: n.body, dir: n.dir, lang: n.lang, icon: n.icon, data: n.data }));
  });
}

// Playwright's default headless shell denies notifications whatever is granted; full Chromium in
// headless mode does not, so this file runs on it (installed by the same `playwright install chromium`).
test.use({ channel: "chromium" });

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await page.goto("/signin");
});

test("a push message becomes a right-to-left Persian notification that carries the page to open", async ({ page }) => {
  const { cdp, registrationId, origin } = await registerServiceWorker(page);
  const message = { title: "سارا یه جا اضافه کرد", body: "کافه لمیز به «آخر هفته» اضافه شد", url: "/l/123" };

  await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId, data: JSON.stringify(message) });

  await expect.poll(() => shownNotifications(page)).toEqual([
    { title: message.title, body: message.body, dir: "rtl", lang: "fa", icon: `${origin}/icons/icon-192.png`, data: { url: "/l/123" } },
  ]);
});

test("a message without a title or link still shows the app's name and links to the home page", async ({ page }) => {
  const { cdp, registrationId, origin } = await registerServiceWorker(page);

  await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId, data: JSON.stringify({ body: "b" }) });

  await expect.poll(() => shownNotifications(page)).toEqual([
    { title: "باهم بریم", body: "b", dir: "rtl", lang: "fa", icon: `${origin}/icons/icon-192.png`, data: { url: "/" } },
  ]);
});

test("a message that is not JSON shows nothing rather than a broken notification", async ({ page }) => {
  const { cdp, registrationId, origin } = await registerServiceWorker(page);

  await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId, data: "not json" });
  // then a good one, so the check below is not just "nothing has happened yet"
  await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId, data: JSON.stringify({ title: "دومی", body: "", url: "/" }) });

  await expect.poll(async () => (await shownNotifications(page)).map((n) => n.title)).toEqual(["دومی"]);
});
