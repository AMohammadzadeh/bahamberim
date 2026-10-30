# Production deployment

Last verified: 30 October 2026 (Asia/Tehran). These are dated observations; check Liara before relying on live status. Follow the [deployment skill](../.agents/skills/liara-deploy/SKILL.md) for future releases and recovery.

## Current release

| Item | Recorded state |
| --- | --- |
| Public site | https://baham-berim.ir; https://www.baham-berim.ir also works |
| Liara app | `baham-berim`, Docker, port 3000, ACTIVE |
| Release | `v19`, ID `6ae4a9fd60fe4a2d3e335b22`, image `nk8c9e9m143b`, READY |
| Rollout verified | 30 October 2026, 18:01:59 Tehran |
| Application source | `design/notification-emails` at `5deddd83d2a372cee1c61978739a720a82f14c81` |
| Database | `bahamberim-db`, PostgreSQL 17.10, private network `bahamberim-net`; public access disabled |

The release adds branded Persian RTL HTML and matching plain text to the five existing activity/weekly emails: place added, place removed, moved to visited, returned to unvisited, and the weekly reminder. Added/removed wording matches the owner's approved sentences. Existing notification triggers, preferences and reminder ranking are preserved. The display setting, redesign, experimental phone notifications and OTP email remain in place.

Verification passed: clean `npm ci`, 184 unit tests, route type generation, typecheck, lint, a configured Neshan production build and Liara's Linux Docker build with npm `11.19.1`. The upload passed the archive and Linux/x64/glibc lockfile preflight: the final preflight archive was 743,797 compressed bytes with 231 files, content SHA-256 `f639f5b9ff397a610cc4fc1ccbb355f81ade43ce6495797c188a5535eb1e33ee`; lockfile SHA-256 `b35760f4720f5efad1daed22b0a4a5e7728a862af2ea4f18da551133cbaa2236`. The clean branch checkout was deployed; generated previews, task helpers and private env files were excluded. No application changes were made after these checks; the subsequent commit only records deployment documentation.

The first operation, `v18` (`6ae4a8af02bd9909bf2f078d`), passed compilation/type checks but timed out while assembling the final Docker layers. After confirming its server state was TIMEDOUT, one retry reused those completed cached layers and succeeded as `v19`. No duplicate operation was started while the first was active.

Both custom-domain HTTPS health endpoints returned HTTP 200 with `{"ok":true}` after the traffic switch. Both domains served the new release-specific build manifest for `yuJ__pyCcu94X0xIvXGGU` (previous build `4Upwm-u2VqBgchzsSZVme`). Live browser checks confirmed Welcome and sign-in rendering, loaded script assets, a decoded and painted Welcome illustration, invalid-password rejection and no browser errors. `/dev/emails` displayed the not-found screen. No production account or content was created and no test email was sent; inbox delivery and email-client rendering remain unverified for these five templates. Production configuration and database schema were unchanged, so no new manual backup was required. The production audit still reports only the previously accepted bundled Neshan SDK advisory described below.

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

Previous healthy code rollback: `v17`, ID `6ae4925edf66f387fdfa34c8`, image `4osbixhpefrd`. It uses the same schema and production configuration as `v19`. A backup restore is a separate destructive operation that can lose subsequent writes and requires authorization.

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
- The production audit still reports GHSA-jrc7-96c5-q579 in the bundled Neshan/MapLibre SDK (two critical package entries, one underlying issue). The owner accepted it temporarily on 27 October; it remains unresolved. A dependency override alone does not replace bundled SDK code.
- Remaining: SDK remediation, Neshan Search activation, optional VAPID/device delivery tests, a backup-restore exercise, and activation/verification of production reminder scheduling. A daily authenticated external workflow and success-only heartbeat are prepared for #3 but remain disabled; follow [reminder scheduling](reminder-scheduling.md) for owner approval, secrets, independent 48-hour monitoring and live evidence gates. No monitor or production setting was changed during preparation. Authenticated live map behavior was not retested during this rollout; local user flows passed with isolated test data.
