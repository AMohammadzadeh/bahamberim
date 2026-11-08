# Phone notifications

Status, 2026-11-03 (#139): a feature, shipped before delivery in Iran is proven, by owner decision (no users yet). Since #150 the account screen's «اعلان‌ها» row opens a Notifications screen with one section per channel. In «روی گوشی», «فعال‌سازی» subscribes this phone; then three switches choose which kinds reach the person's phones: someone else adds or removes a place, marks one «رفتیم» or sends it back to the to-do list, in any of the person's lists. The switches are per account (`push_added`, `push_removed`, `push_status`), so a second phone inherits them. The email section has its own switches, and an email's unsubscribe link changes only those. To stop one phone, the person blocks notifications in the phone's settings or signs out there. Result, 2026-11-05: notifications reach Android Chrome in Iran, with and without a VPN (owner's test, #21 closed); the retry hardening from #147 shipped in deploy-v31. iPhone delivery from Iran is still untested; if it fails, the phone section is hidden on iPhone.

## Push services and Iran
The app is a web app added to the home screen, so phone notifications use Web Push. Each browser delivers them through its own push service:

| Phone and browser | Push service | Known risk in Iran |
|---|---|---|
| Android, Chrome | Google (fcm.googleapis.com) | Google cut Firebase Cloud Messaging off for Iranian users in 2022 ([Digiato](https://digiato.com/article/2022/08/09/firebase-cloud-messaging-banned-in-iran-by-google)); delivered in the owner's 2026-11-05 test (#21) |
| iPhone, app added to the home screen (iOS 16.4+) | Apple (web.push.apple.com) | unknown; does not work in a Safari tab at all |
| Android, Firefox | Mozilla | unknown |

## How it works
- `public/sw.js`: service worker; shows the notification and opens the app when it is tapped. No caching.
- `src/app/profile/phone-notifications.tsx`: asks for permission and subscribes this phone. If the browser cannot reach its push service (`AbortError`), it tries twice more (after 1 s and 2 s) before showing the error (#147).
- `src/lib/core/notify.ts`: on each list event, queues a notification for every other member whose phone switch for that kind is on (title: the list, body: who did what, link: the list). Not filtered by the email switches, so an email's unsubscribe link never silences a phone.
- `src/lib/push-queue.ts`: sends each queued notification after the response (`after()` from `next/server`), so a slow or blocked push service never slows down the change. Logs structured `push delivery` records (service, acceptance and status code), or `push failed` with a safe error kind.
- `src/lib/core/push.ts`: saves and removes subscriptions (table `push_subscriptions`, migration `0004`), sends to all of a person's phones, and reports each push service's answer. Gone subscriptions (404/410) are deleted.
- `src/lib/push-sender.ts`: the real sender (`web-push` package, signed with our VAPID keys). Each notification is kept by the push service for 24 hours (so a phone cut off from Google for hours still gets it) and sent with high urgency (so Android delivers it while the phone is idle). A send the push service did not answer, or answered with 429 or 5xx, is tried twice more (after 1 s and 3 s) and each retry is logged as `push retry` with the service, attempt and status code (#147).
- Tests: `src/lib/core/push.test.ts` (subscriptions, with a fake sender), `src/lib/push-sender.test.ts` (what goes on the wire), `e2e/service-worker.spec.ts` (fallback notification fields and invalid payloads).

## Server setup
Production: generate a production-only pair (never the development one) and set both variables in Liara before or with the deploy that ships #139, then update the VAPID line in `docs/liara-deployment.md`.
Two environment variables, a key pair made once with `npx web-push generate-vapid-keys`:
- `VAPID_PUBLIC_KEY` (public; the account page hands it to the browser at request time, so no rebuild is needed)
- `VAPID_PRIVATE_KEY` (secret)

Without them the app works as before, the phone row is hidden and nothing is sent.

Development has its own pair in `.env.local`. Production needs a separate pair set on the server. Changing the pair later makes every phone subscribe again. The migration runs on start like the others.

## Test without production
Each layer proves something the one before cannot. Only the last needs a phone.

| Layer | Proves | How |
|---|---|---|
| 1. Encryption and signing | what `web-push` sends can be decrypted by the browser's key and carries a valid VAPID token for that push service | `src/lib/push-sender.test.ts`, in `npm test`. Catches the request in memory and decrypts it per RFC 8291; no network. |
| 2. Service worker | `sw.js` uses the app name and home-page link when they are missing, sets `rtl`/`fa`, and ignores a payload that is not JSON | `e2e/service-worker.spec.ts`, in `npm run test:e2e`. Delivers a push through the DevTools protocol (`ServiceWorker.deliverPushMessage`). Runs on full Chromium, because Playwright's default headless shell always denies notifications. Check custom notification text, destination and tapping by hand below (#21). |
| 3. Real push services | our keys are accepted by Google's and Mozilla's servers | Docker staging stack (`docs/staging.md`) with VAPID keys, opened at `http://localhost:3100` in desktop Chrome or Firefox (browsers treat `localhost` as secure, so no HTTPS is needed). Two accounts in one list (two browser profiles), «فعال‌سازی» on in one, a change in the other; the server log shows a `push delivery` record with the service and status code. |
| 4. Phone, carrier, push service | the phone can reach its push service from Iran, and the notification shows | below |

Desktop Chrome's DevTools (Application, Service workers, "Push") also sends a test push to the page's worker by hand.

Apple and `web-push` accept only an `https:` or `mailto:` contact in the VAPID token, and Apple refuses `localhost`. So on a stack whose `APP_URL` is not public HTTPS, the token names the support address (`mailto:`) instead (`vapidSubject` in `src/lib/push-sender.ts`).

### Phones and emulators
- **Android emulator (no phone):** Android Studio, a device with a **Google Play** system image (images without Play Services have no web push). Start the staging stack, then `adb reverse tcp:3100 tcp:3100`, and open `http://localhost:3100` in the emulator's Chrome. `chrome://inspect` on the laptop shows its service worker and console.
- **Android phone by USB:** the same `adb reverse` with USB debugging on. Turn the phone's Wi-Fi off so its own connection to Google goes over the carrier.
- **Which network is tested:** the emulator uses the laptop's connection. To test a carrier, connect the laptop to a phone hotspot with that carrier's SIM (MCI, Irancell, Rightel) and run the test once per SIM.
- **iPhone:** there is no iOS emulator on Windows. Apple's iOS Simulator (Mac with Xcode) supports web push for home-screen apps, but not over an Iranian carrier. A real iPhone needs real HTTPS and the app opened from the home screen, so it needs the staging app on Liara (#131) or production.
- **What no emulator shows:** brand battery savers (Xiaomi, Samsung) that stop background delivery, and phones without Google Play Services (newer Huawei), which get no web push at all.

## The test, step by step
Two people in one list, on production (the owner's plan, #139). Android can also run against a laptop stack (above).
1. Android: open the site in Chrome, sign in, account screen, «اعلان‌ها», tap «فعال‌سازی» and allow notifications.
2. iPhone (iOS 16.4+): open the site in Safari itself (not inside Telegram or WhatsApp; use «Open in Safari»), Share, «Add to Home Screen», open the app from the home screen and sign in again there (the home-screen app keeps its own sign-in), then the same «فعال‌سازی». In a Safari tab the section says to install the app first and offers «نصب برنامه».
3. One person makes a list and invites the other. Each in turn adds a place, marks one «رفتیم», sends it back and removes it, with the other phone locked. Note for each phone whether «فعال‌سازی» worked (if not, the error shown) and whether each notification arrived. Tap one: it should open that list. Try once with a VPN and once without, and on each carrier you can.
4. Read the server log (Liara) for each send: `push delivery` includes a `services` array with `service`, `ok` and `statusCode`. `fcm.googleapis.com` with `ok: true` and `statusCode: 201` means Google accepted it; `web.push.apple.com` with the same result means Apple did. A failure has `ok: false` and a status code, or `null` when the push service could not be reached. Accepted but not shown still needs the real-phone check; acceptance does not prove display.

A failure on «فعال‌سازی» (for example `AbortError`, after three tries) usually means the phone could not reach its push service.

Which leg failed: `push retry` lines mean our server had trouble reaching the push service; a `push delivery` with `ok: true` and no notification on the phone means Google (or Apple) accepted it but the phone's own connection to its push service did not deliver it.

## After the test
- If notifications arrive on both: record the result in #21 and close it.
- If one platform fails in Iran: remove the phone section (or hide it on that platform) in the next version. For Android, an Iranian push provider (Najva, Pushe) works only through a native app.
