# Production deployment

Last verified: 30 October 2026 (Asia/Tehran). These are dated observations; check Liara before relying on live status. Follow the [deployment skill](../.agents/skills/liara-deploy/SKILL.md) for future releases and recovery.

## Current release

| Item | Recorded state |
| --- | --- |
| Public site | https://baham-berim.ir; https://www.baham-berim.ir also works |
| Liara app | `baham-berim`, Docker, port 3000, ACTIVE |
| Release | `v17`, ID `6ae4925edf66f387fdfa34c8`, image `4osbixhpefrd`, READY |
| Rollout completed | 30 October 2026, 16:24:19 Tehran |
| Application source | `feature/display-mode` at `738e171`, including display-mode feature `26673fe` |
| Database | `bahamberim-db`, PostgreSQL 17.10, private network `bahamberim-net`; public access disabled |

The release adds a per-device display setting: light (default), dark, or automatic (follows the system), saved in a cookie. It retains the redesign, per-event email preferences, experimental phone-notification support, and branded OTP email.

Verification passed: 175 unit tests, four local Playwright scenarios, route type generation, typecheck, lint, configured Neshan production build, and Liara's Linux Docker build with npm `11.19.1`. Additional local browser checks saved and restored all three display settings through the account screen. The exact upload passed the Liara archive and Linux/x64/glibc lockfile preflight: 735,183 compressed bytes, 227 files, content SHA-256 `f365501cf4df732b5908a45e0c11517a4cddea5a12ed2bbe348f50f0745fac5b`; lockfile SHA-256 `b35760f4720f5efad1daed22b0a4a5e7728a862af2ea4f18da551133cbaa2236`. A clean Git export was used, with generated map-worker assets and `next-env.d.ts`; no uncommitted application changes or private env files were included.

Both custom-domain HTTPS health endpoints returned HTTP 200 with `{"ok":true}` after rollout. Live browser checks confirmed the new server-rendered theme attribute and matching light/dark backgrounds for all three cookie values, with light as the default on a dark-mode device. Welcome and sign-in rendered, the Welcome illustration decoded and painted, an invalid password was rejected, and no browser errors appeared. `/dev/emails` displayed the not-found screen. Saving through the authenticated account screen was checked locally; no production account or test data was created. Production configuration and database schema were unchanged, so no new manual backup was required. The production dependency audit still reports only the previously accepted bundled Neshan SDK advisory described below.

## Configuration

- `APP_URL=https://baham-berim.ir`, `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1`.
- Private `DATABASE_URL`, independent `AUTH_SECRET` and `CRON_SECRET`, SMTP password, and Neshan service key are held in Liara, outside source control.
- Maps use `NEXT_PUBLIC_MAP_PROVIDER=neshan` and the existing public website key. Supply both as Docker build arguments as well as runtime settings. Keep `NESHAN_API_KEY` server-only.
- `NESHAN_SEARCH=0`: Photon handles place search; Neshan reverse geocoding is configured.
- VAPID keys are not configured in production. The experimental phone-notification controls therefore stay hidden; see [phone notifications](phone-notifications.md).
- Development email pages and mock authentication remain disabled in production.

The approved infrastructure budget, recorded 27 October 2026, is 2,475,000 toman per 30 days including tax, billed hourly: app Mars/basic (1 GB RAM, 1 CPU, 10 GB disk), 1,430,000 toman; database Earth/silver (512 MB RAM, 0.5 CPU, 5 GB disk), 1,045,000 toman. Check the console for subsequent pricing or resource changes.

## Database and recovery

All five migrations (`0000` through `0004`) are applied. The latest migrations add `users.notify_removed`, `users.notify_status` (NOT NULL, default true), and `push_subscriptions`. Application database initialization applies migrations.

The verified pre-change manual backup is `manual/2026-10-30T13-53-11-1793355791893.dump.tar.gz`: 10,011 bytes, completed at 13:53:14 Tehran. Liara also showed automatic daily backups. Restore has not been tested.

Previous healthy code rollback: `v16`, ID `6ae4756a82b4aff89e778ebd`, image `7uscufudj7m4`. It uses the same schema and production configuration as `v17`. A backup restore is a separate destructive operation that can lose subsequent writes and requires authorization.

The owner-authorized account linking for `ahmad` and `sepidehsemi` completed on 30 October. Their existing email-only duplicates were empty apart from sessions. Original username-account IDs, passwords, names, preferences, content, memberships, and all session rows were preserved. No further account cleanup is pending or implied.

## Domain and email

Liara DNS is authoritative through `ns1.liara.zone` and `ns2.liara.zone`; the domain is registered at Server.ir. Apex and www have working HTTPS certificates. Keep Netafraz as the mail provider on the existing E1 Iran hosting service; the noreply and support mailboxes already exist.

- SMTP: `server15c.irwebspace.com:587`, verified STARTTLS.
- Sender/authentication mailbox: `noreply@baham-berim.ir`; From: `باهم بریم <noreply@baham-berim.ir>`.
- Replies and support: `support@baham-berim.ir`. See [OTP email](otp-email.md) for template behavior.
- DNS: `mail` A `185.73.226.25`; apex MX priority 10 to `mail.baham-berim.ir`; SPF `v=spf1 mx ip4:185.73.226.0/24 include:_auxspf.axspace.com ~all`; provider DKIM at `x._domainkey`; DMARC `v=DMARC1; p=none; adkim=r; aspf=r`.

On 30 October, a real OTP from noreply reached the authorized owner's Gmail primary inbox with SPF, DKIM, and DMARC PASS; entering it authenticated successfully. The redesign rollout did not send another email. Never treat SMTP acceptance as proof of inbox receipt.

## Deployment constraints and remaining work

- Windows npm 11.6.2 can omit optional `@emnapi` lock entries required by Liara's npm 11.19.1. The repaired lockfile preserves every existing package version. If this recurs, regenerate in an isolated directory with the builder's npm version and a Linux/x64/glibc target, then inspect the diff. Linux install/build success remains the gate.
- Exclude design references and generated artifacts from uploads. Removing `design-work` from the deployment archive reduced it from 27.8 MB to 710 KB and avoided a source-transfer timeout.
- The production audit still reports GHSA-jrc7-96c5-q579 in the bundled Neshan/MapLibre SDK (two critical package entries, one underlying issue). The owner accepted it temporarily on 27 October; it remains unresolved. A dependency override alone does not replace bundled SDK code.
- Remaining: SDK remediation, Neshan Search activation, optional VAPID/device delivery tests, a backup-restore exercise, and verification of production reminder scheduling. Authenticated live map behavior was not retested during this rollout; local user flows passed with isolated test data.
