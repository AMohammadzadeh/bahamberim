# Production deployment

Last verified: 31 October 2026 (Asia/Tehran). These are dated observations; check Liara before relying on live status. Follow the [deployment skill](../.agents/skills/liara-deploy/SKILL.md) for future releases and recovery.

## Current release

| Item | Recorded state |
| --- | --- |
| Public site | https://baham-berim.ir; https://www.baham-berim.ir also works |
| Liara app | `baham-berim`, Docker, port 3000, ACTIVE |
| Release | `v20`, ID `6ae5e920651f587ff054609f`, READY |
| Rollout verified | 31 October 2026, 16:48 Tehran; both custom domains serve the release-specific assets |
| Application source | `main` at `2a000816cdf49fb35b6e7445418d2cad3b86ce1b` |
| Database | `bahamberim-db`, PostgreSQL 17.10, private network `bahamberim-net`; public access disabled |

The release includes merged PRs #60, #50, #52 and #47: notification mail failures no longer fail an already-saved user action; non-login mail has lower caps to reserve sign-in capacity; private routes receive crawler exclusions; and invite links have Persian share metadata and a static image. Existing branded emails, display settings and map behavior remain in place. No unmerged PR is included, and reminder scheduling, Neshan Search, analytics and error-tracker provisioning were not activated. Owner deployment authorization and evidence are recorded in [issue #62](https://github.com/AMohammadzadeh/bahamberim/issues/62).

Exact-source [Linux CI](https://github.com/AMohammadzadeh/bahamberim/actions/runs/41202409124) passed `npm ci`, route type generation, typecheck, lint, 218 unit tests in 23 files and 7 production-build E2E tests. The clean Git export passed archive review and the Linux/x64/glibc lockfile preflight with npm `11.19.1`: approximately 695 KB compressed, 286 files, inventory content SHA-256 `4a8d016bb01fbdf156e5827c32abe69ba8365451b2c6c7987efe5863b23eea88`; unchanged lockfile SHA-256 `b35760f4720f5efad1daed22b0a4a5e7728a862af2ea4f18da551133cbaa2236`. The deployed export excludes private env files, local data, task helpers and the checkout's `.claude/skills` junction. Neshan's existing public provider/key were supplied privately as Docker build arguments; runtime settings were preserved. Liara accepted the Docker build and reported READY; the available build-log snapshot stopped at the first package-file copy, so this release's builder npm version was not independently captured from logs.

One deployment operation was created at 13:12 UTC and reported READY by 13:17 UTC. There was no retry or resource-plan change. The previous release `v19` stayed healthy during the build.

After the traffic switch, both custom-domain HTTPS health endpoints returned HTTP 200 with `{"ok":true}` and `X-Robots-Tag: noindex, nofollow`. On both domains `/og.png` changed from the previous release's 404 to HTTP 200 and matched source SHA-256 `5c5295d3a1857dd44ab611b5d5bddf083b5b45be9225cbf790c0412736a88888`; `/robots.txt` and `/sitemap.xml` returned HTTP 200 with the intended canonical origin and private-route rules. A 390 px Chromium check confirmed painted Welcome artwork, 11 loaded script assets, sign-in rendering, invalid-password rejection, generic unknown-invite share metadata/noindex and no browser errors. `/dev/emails` rendered not-found. The screenshot was visually inspected. No production account or content was created and no test email was sent. A real messenger preview, inbox delivery and notification behavior under an exhausted live mail budget were not exercised; the latter is covered by the reviewed regression tests. Production configuration and schema were unchanged, so no new manual backup was required. The audit still reports only the existing accepted Neshan/MapLibre advisory described below.

## Configuration

- `APP_URL=https://baham-berim.ir`, `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1`.
- Private `DATABASE_URL`, independent `AUTH_SECRET` and `CRON_SECRET`, SMTP password, and Neshan service key are held in Liara, outside source control.
- Maps use `NEXT_PUBLIC_MAP_PROVIDER=neshan` and the existing public website key. Supply both as Docker build arguments as well as runtime settings. Keep `NESHAN_API_KEY` server-only.
- `NESHAN_SEARCH=0`: Photon handles place search; Neshan reverse geocoding is configured.
- VAPID keys are not configured in production. The experimental phone-notification controls therefore stay hidden; see [phone notifications](phone-notifications.md).
- Development email pages and mock authentication remain disabled in production.
- SMTP limit overrides are unset. The shared defaults remain 80/hour and 400/day; notification and reminder mail now share lower defaults of 40/hour and 200/day. Notification errors are logged without failing saved actions; a failed recipient still stops subsequent event notifications. The production reminder scheduler remains unconfigured.

The approved infrastructure budget, recorded 27 October 2026, is 2,475,000 toman per 30 days including tax, billed hourly: app Mars/basic (1 GB RAM, 1 CPU, 10 GB disk), 1,430,000 toman; database Earth/silver (512 MB RAM, 0.5 CPU, 5 GB disk), 1,045,000 toman. Check the console for subsequent pricing or resource changes.

## Database and recovery

All five migrations (`0000` through `0004`) are applied. The latest migrations add `users.notify_removed`, `users.notify_status` (NOT NULL, default true), and `push_subscriptions`. Application database initialization applies migrations.

The verified pre-change manual backup is `manual/2026-10-30T13-53-11-1793355791893.dump.tar.gz`: 10,011 bytes, completed at 13:53:14 Tehran. Liara also showed automatic daily backups. Restore has not been tested.

Previous healthy code rollback: `v19`, ID `6ae4a9fd60fe4a2d3e335b22`, image `nk8c9e9m143b`. It uses the same schema and production configuration as `v20`; rolling back removes the lower notification caps and notification-error handling, leaving unused mail-window rows. A backup restore is a separate destructive operation that can lose subsequent writes and requires authorization.

The owner-authorized account linking for `ahmad` and `sepidehsemi` completed on 30 October. Their existing email-only duplicates were empty apart from sessions. Original username-account IDs, passwords, names, preferences, content, memberships, and all session rows were preserved. No further account cleanup is pending or implied.

## Domain and email

Liara DNS is authoritative through `ns1.liara.zone` and `ns2.liara.zone`; the domain is registered at Server.ir. Apex and www have working HTTPS certificates. Keep Netafraz as the mail provider on the existing E1 Iran hosting service; the noreply and support mailboxes already exist.

- SMTP: `server15c.irwebspace.com:587`, verified STARTTLS.
- Sender/authentication mailbox: `noreply@baham-berim.ir`; From: `باهم بریم <noreply@baham-berim.ir>`.
- Replies and support: `support@baham-berim.ir`. See [OTP email](otp-email.md) for template behavior.
- DNS: `mail` A `185.73.226.25`; apex MX priority 10 to `mail.baham-berim.ir`; SPF `v=spf1 mx ip4:185.73.226.0/24 include:_auxspf.axspace.com ~all`; provider DKIM at `x._domainkey`; DMARC `v=DMARC1; p=none; adkim=r; aspf=r`.

On 30 October, a real OTP from noreply reached the authorized owner's Gmail primary inbox with SPF, DKIM, and DMARC PASS; entering it authenticated successfully. The activity-email rollout did not send a test email. Never treat SMTP acceptance as proof of inbox receipt.

## Deployment constraints and remaining work

- Windows npm 11.6.2 can omit optional `@emnapi` lock entries required by Liara's npm 11.19.1. The repaired lockfile preserves every existing package version. If this recurs, regenerate in an isolated directory with the builder's npm version and a Linux/x64/glibc target, then inspect the diff. Linux install/build success remains the gate.
- Exclude design references and generated artifacts from uploads. Removing `design-work` from the deployment archive reduced it from 27.8 MB to 710 KB and avoided a source-transfer timeout.
- The production audit still reports GHSA-jrc7-96c5-q579 in the bundled Neshan/MapLibre SDK (two critical package entries, one underlying issue; tracked in #14). The owner accepted it temporarily on 27 October and authorized this release after sharing Neshan's guidance that official trusted styles avoid the malicious-attribution attack path. Current code fixes the Neshan style to `https://static.neshan.org/sdk/maplibre/styles/light.json` and exposes no user-supplied style or attribution option. This relies on trusted provider content and does not remediate the dependency; reassess before introducing custom styles/attribution. A dependency override alone does not replace bundled SDK code.
- Remaining: SDK remediation, Neshan Search activation, optional VAPID/device delivery tests, a backup-restore exercise, and activation/verification of production reminder scheduling. A daily authenticated external workflow and success-only heartbeat are prepared for #3 but remain disabled; follow [reminder scheduling](reminder-scheduling.md) for owner approval, secrets, independent 48-hour monitoring and live evidence gates. No monitor or production setting was changed during preparation. Authenticated live map behavior was not retested during this rollout; local user flows passed with isolated test data.
