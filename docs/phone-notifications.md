# Phone notifications (test)

Status, 2026-10-30: a test only. The account screen has a switch «اعلان روی گوشی (آزمایشی)» and a button «فرستادن اعلان آزمایشی». Nothing else in the app sends phone notifications yet. Email notifications (place added, removed, «رفتیم» or back to the to-do list) are built and stay as the fallback.

## Why a test first
The app is a web app added to the home screen, so phone notifications use Web Push. Each browser delivers them through its own push service:

| Phone and browser | Push service | Known risk in Iran |
|---|---|---|
| Android, Chrome | Google (fcm.googleapis.com) | Google cut Firebase Cloud Messaging off for Iranian users in 2022 ([Digiato](https://digiato.com/article/2022/08/09/firebase-cloud-messaging-banned-in-iran-by-google)); current state unknown |
| iPhone, app added to the home screen (iOS 16.4+) | Apple (web.push.apple.com) | unknown; does not work in a Safari tab at all |
| Android, Firefox | Mozilla | unknown |

## How it works
- `public/sw.js`: service worker; shows the notification and opens the app when it is tapped. No caching.
- `src/app/profile/phone-notifications.tsx`: asks for permission, subscribes this phone, sends the test.
- `src/lib/core/push.ts`: saves and removes subscriptions (table `push_subscriptions`, migration `0004`), sends to all of a person's phones, and reports each push service's answer. Gone subscriptions (404/410) are deleted.
- `src/lib/push-sender.ts`: the real sender (`web-push` package, signed with our VAPID keys).
- Tests: `src/lib/core/push.test.ts` (subscriptions, with a fake sender), `src/lib/push-sender.test.ts` (what goes on the wire), `e2e/service-worker.spec.ts` (what the phone shows).

## Server setup
Two environment variables, a key pair made once with `npx web-push generate-vapid-keys`:
- `VAPID_PUBLIC_KEY` (public; the account page hands it to the browser at request time, so no rebuild is needed)
- `VAPID_PRIVATE_KEY` (secret)

Without them the app works as before and the phone row is hidden.

Development has its own pair in `.env.local`. Production needs a separate pair set on the server. Changing the pair later makes every phone subscribe again. The migration runs on start like the others.

## Test without production
Each layer proves something the one before cannot. Only the last needs a phone.

| Layer | Proves | How |
|---|---|---|
| 1. Encryption and signing | what `web-push` sends can be decrypted by the browser's key and carries a valid VAPID token for that push service | `src/lib/push-sender.test.ts`, in `npm test`. Catches the request in memory and decrypts it per RFC 8291; no network. |
| 2. Service worker | `sw.js` shows the right title, body, `rtl`/`fa` and link, and ignores a payload that is not JSON | `e2e/service-worker.spec.ts`, in `npm run test:e2e`. Delivers a push through the DevTools protocol (`ServiceWorker.deliverPushMessage`). Runs on full Chromium, because Playwright's default headless shell always denies notifications. Tapping cannot be simulated; check it by hand. |
| 3. Real push services | our keys are accepted by Google's and Mozilla's servers | Docker staging stack (`docs/staging.md`) with VAPID keys, opened at `http://localhost:3100` in desktop Chrome or Firefox (browsers treat `localhost` as secure, so no HTTPS is needed). Sign in, account screen, turn on the switch, tap the test button. |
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
Android can run against a laptop stack (above). iPhone needs an HTTPS site: the staging app (#131) or production.
1. Android: open the site in Chrome, sign in, account screen, turn on «اعلان روی گوشی», allow notifications, tap «فرستادن اعلان آزمایشی».
2. iPhone: open the site in Safari, Share, «Add to Home Screen», open the app from the home screen, then the same steps.
3. For each phone note: did the switch turn on (if not, the error shown), what the result line says for the push service, and whether the notification appeared. Try once with a VPN and once without.

What the result means: "فرستاده شد" = the push service accepted it; only the phone shows whether it arrived. A failure when turning the switch on (for example `AbortError`) usually means the phone could not reach its push service.

## After the test
- If notifications arrive: send them for the same events as the emails, with the same per-kind switches.
- If Android fails in Iran: look at an Iranian push provider (Najva, Pushe) or keep email only for Android.
