# Production deployment

Last verified: 31 October 2026 (Asia/Tehran). These are dated observations; check Liara before relying on live status. Follow the [deployment skill](../.agents/skills/liara-deploy/SKILL.md) for future releases and recovery.

This file holds live-state facts: what exists in production and how to recover it. Each deploy is recorded as a [GitHub release](https://github.com/AMohammadzadeh/bahamberim/releases) on the deployed commit, not here. Edit this file only when a fact below changes, inside the PR that changes it.

## Current release

| Item | Recorded state |
| --- | --- |
| Public site | https://baham-berim.ir; https://www.baham-berim.ir also works |
| Liara app | `baham-berim`, Docker, port 3000, ACTIVE |
| Release | `v20`, ID `6ae5e920651f587ff054609f`, READY; image not recorded |
| Deployed source | `main` at `2a000816cdf49fb35b6e7445418d2cad3b86ce1b` |
| Rolled out | 31 October 2026 |
| Database | `bahamberim-db`, PostgreSQL 17.10, private network `bahamberim-net`; public access disabled |

Per-deploy evidence lives in the release `deploy-v<n>`; releases up to and including v20 were recorded in this file's Git history.

## Configuration

- `APP_URL=https://baham-berim.ir`, `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1`.
- Private `DATABASE_URL`, independent `AUTH_SECRET` and `CRON_SECRET`, SMTP password, and Neshan service key are held in Liara, outside source control.
- Maps use `NEXT_PUBLIC_MAP_PROVIDER=neshan` and the existing public website key. Supply both as Docker build arguments as well as runtime settings. Keep `NESHAN_API_KEY` server-only.
- `NESHAN_SEARCH=0`: Photon handles place search; Neshan reverse geocoding is configured.
- On 1 November 2026, the owner selected Neshan Search and its separate server-only `NESHAN_SEARCH_API_KEY` was saved in Liara. The existing `NESHAN_API_KEY` (reverse geocoding), website map key and every other environment setting were preserved. Direct API probes returned HTTP 200 with 30 Search items using the new key and HTTP 200 for reverse using the existing key; each key returned HTTP 485 for the other service. Search remains disabled: release the separate-credential provider fix (#81) before setting `NESHAN_SEARCH=1`. This configuration save did not deploy code. Both production origins returned health HTTP 200 with `{"ok":true}` afterward; Iranian-network/app-level Search acceptance is still pending under #2.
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

On 30 October, a real OTP from noreply reached the authorized owner's Gmail primary inbox with SPF, DKIM, and DMARC PASS; entering it authenticated successfully. Never treat SMTP acceptance as proof of inbox receipt.

## Deployment constraints and remaining work

- **Before the first deployment containing #2's fail-closed search change:** configure a provisioned `PLACE_SEARCH_URL` or enable activated Neshan Search with `NESHAN_SEARCH=1` and its service key, before or with that release. The recorded `NESHAN_SEARCH=0` with no `PLACE_SEARCH_URL` would make user-visible place search unavailable on the next deploy from `main`, including a deploy for an unrelated change. Pin/link entry remains available. Verify the current settings; the owner's `go` must cover the provider choice and this configuration-before-release order. See [self-hosting](self-hosting.md) for provider setup and the Iranian-network acceptance check.
- **Before enforcing the report-only CSP:** exercise an authenticated Neshan map with its real staging key and inspect browser violations while loading tiles and using its worker/RTL plugin. Current automated browser coverage uses OSM; Neshan host/worker policy assertions alone do not verify live rendering. Keep CSP report-only until that check passes.
- Windows npm 11.6.2 can omit optional `@emnapi` lock entries required by Liara's npm 11.19.1. The repaired lockfile preserves every existing package version. If this recurs, regenerate in an isolated directory with the builder's npm version and a Linux/x64/glibc target, then inspect the diff. Linux install/build success remains the gate.
- Exclude design references and generated artifacts from uploads. Removing `design-work` from the deployment archive reduced it from 27.8 MB to 710 KB and avoided a source-transfer timeout.
- The production audit still reports GHSA-jrc7-96c5-q579 in the bundled Neshan/MapLibre SDK (two critical package entries, one underlying issue; tracked in #14). The owner accepted it temporarily on 27 October and authorized this release after sharing Neshan's guidance that official trusted styles avoid the malicious-attribution attack path. Current code fixes the Neshan style to `https://static.neshan.org/sdk/maplibre/styles/light.json` and exposes no user-supplied style or attribution option. This relies on trusted provider content and does not remediate the dependency; reassess before introducing custom styles/attribution. A dependency override alone does not replace bundled SDK code.
- Remaining: SDK remediation, Neshan Search activation, optional VAPID/device delivery tests, a backup-restore exercise, and activation/verification of production reminder scheduling. A daily authenticated external workflow and completed-run heartbeat are prepared for #3 but remain disabled; follow [reminder scheduling](reminder-scheduling.md) for owner approval, secrets, independent 48-hour monitoring and live evidence gates.
