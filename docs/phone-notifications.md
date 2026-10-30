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

## Server setup
Two environment variables, a key pair made once with `npx web-push generate-vapid-keys`:
- `VAPID_PUBLIC_KEY` (public; the account page hands it to the browser at request time, so no rebuild is needed)
- `VAPID_PRIVATE_KEY` (secret)

Without them the app works as before and the phone row is hidden.

Development has its own pair in `.env.local`. Production needs a separate pair set on the server. Changing the pair later makes every phone subscribe again. The migration runs on start like the others.

## The test, step by step
Needs HTTPS, so it runs on the deployed site, not on a PC's localhost from a phone.
1. Android: open the site in Chrome, sign in, account screen, turn on «اعلان روی گوشی», allow notifications, tap «فرستادن اعلان آزمایشی».
2. iPhone: open the site in Safari, Share, «Add to Home Screen», open the app from the home screen, then the same steps.
3. For each phone note: did the switch turn on (if not, the error shown), what the result line says for the push service, and whether the notification appeared. Try once with a VPN and once without.

What the result means: "فرستاده شد" = the push service accepted it; only the phone shows whether it arrived. A failure when turning the switch on (for example `AbortError`) usually means the phone could not reach its push service.

## After the test
- If notifications arrive: send them for the same events as the emails, with the same per-kind switches.
- If Android fails in Iran: look at an Iranian push provider (Najva, Pushe) or keep email only for Android.
