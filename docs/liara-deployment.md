# Production deployment

Last verified: 2 November 2026 (Asia/Tehran). These are dated observations; check Liara before relying on live status. Follow the [deployment skill](../.agents/skills/liara-deploy/SKILL.md) for future releases and recovery.

This file holds live-state facts: what exists in production and how to recover it. Each deploy is recorded as a [GitHub release](https://github.com/AMohammadzadeh/bahamberim/releases) on the deployed commit, not here. Edit this file only when a fact below changes, inside the PR that changes it.

## Current release

| Item | Recorded state |
| --- | --- |
| Public site | https://baham-berim.ir; https://www.baham-berim.ir also works |
| Liara app | `baham-berim`, Docker, port 3000, ACTIVE |
| Release | `v24`, ID `6ae7a2e6c3619eefc8231e0f`, READY; image `registry.c1.liara.ir/apps/6ae0716c84a8c39e561d1e4f:7a8fs7z0zbop` |
| Deployed source | `main` snapshot `2e12cb32e1e9d585721d1fdd0548e0a0519a199f`; validated local runtime artifact, with packaging provenance in `deploy-v24` |
| Rolled out | 2 November 2026 |
| Database | `bahamberim-db`, PostgreSQL 17.10, private network `bahamberim-net`; public access disabled |

Per-deploy evidence lives in the release `deploy-v<n>`; releases up to and including v20 were recorded in this file's Git history.

## Configuration

- `APP_URL=https://baham-berim.ir`, `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1`.
- Private `DATABASE_URL`, independent `AUTH_SECRET` and `CRON_SECRET`, SMTP password, and Neshan service keys are held in Liara, outside source control.
- Maps use `NEXT_PUBLIC_MAP_PROVIDER=neshan` and the existing public website key. Supply both as Docker build arguments as well as runtime settings. Keep `NESHAN_API_KEY` and `NESHAN_SEARCH_API_KEY` server-only.
- `NESHAN_SEARCH=1`: Neshan handles place search; Neshan reverse geocoding is configured.
- `NESHAN_SEARCH_API_KEY` is the independent Search credential; `NESHAN_API_KEY` remains the reverse-geocoding credential. Search was activated in v22 and preserved/read back in v24. The remaining dedicated-staging and authenticated UI checks are tracked in #92, with Iranian-network production acceptance in #2.
- VAPID keys are not configured in production, so the phone-notification switch stays hidden and nothing is sent; see [phone notifications](phone-notifications.md). The deploy of #139 generates a production-only pair (`npx web-push generate-vapid-keys`) and sets `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in Liara; record it here when done. Never reuse the development pair.
- Development email pages and mock authentication remain disabled in production.
- SMTP limit overrides are unset. The shared defaults remain 80/hour and 400/day; notification and reminder mail now share lower defaults of 40/hour and 200/day. Notification errors are logged without failing saved actions; a failed recipient still stops subsequent event notifications. The production reminder scheduler remains unconfigured.

The approved infrastructure budget, recorded 27 October 2026, is 2,475,000 toman per 30 days including tax, billed hourly: app Mars/basic (1 GB RAM, 1 CPU, 10 GB disk), 1,430,000 toman; database Earth/silver (512 MB RAM, 0.5 CPU, 5 GB disk), 1,045,000 toman. Check the console for subsequent pricing or resource changes.

## Error tracking

GlitchTip is hosted at `https://errors.baham-berim.ir` in the Liara Docker app `bahamberim-errors` (port 8000, Earth/basic: 512 MB RAM, 0.5 CPU). It runs GlitchTip 6.2.6 from `glitchtip/glitchtip@sha256:a3d8eb1b36c1e1603d55ab32711ea3dd8115874742a781a57391a62a16e0dff6`, using `SERVER_ROLE=all_in_one` and an empty `VALKEY_URL`; there is no Redis service. Its initial Liara release is `v1`, ID `6ae78c1147edae9dccc6eaa6`. This is a separate app's release numbering, not a BahamBerim `deploy-v1` release.

- Permanent hostname: `errors` CNAME points directly to `damavand.liara.cloud`, with ownership TXT at `liara-challenge.errors` and renewal CNAME `_acme-challenge.errors` pointing to `errors-baham-berim-ir._acme-challenge.liara.cloud`. Keep both validation records for future ownership/certificate checks. Authoritative DNS and Google/Cloudflare address resolution were verified. Liara issued a certificate for `errors.baham-berim.ir`; its trusted TLS chain and hostname were verified. The temporary `bahamberim-errors.liara.run` hostname is disabled.
- GlitchTip's `GLITCHTIP_DOMAIN` and `CSRF_TRUSTED_ORIGINS` use `https://errors.baham-berim.ir`; `ALLOWED_HOSTS` contains this hostname and loopback names only. Administrator login and a real SDK staging event with ten frames and filtered personal/IP data were verified on the permanent HTTPS origin. The private staging/production DSN handoff and owner-access URL use this hostname; project IDs and public keys are unchanged. Do not bake the old temporary hostname into a website build.

- Storage: separate PostgreSQL 17.10 database `bahamberim-errors-db` on `bahamberim-net`, Earth/silver (512 MB RAM, 5 GB disk), with public access disabled. `max_locks_per_transaction=512` was read back after restarting this database. The silver bundle includes seven daily backups and two manual backup slots; restore is untested.
- Configuration: 30-day retention, logs and uptime monitoring disabled, outbound email disabled (`EMAIL_URL=consolemail://`). Registration is disabled after the initial administrator. The owner account uses the email on the Liara account; change it through GlitchTip account settings if needed. Credentials and project DSNs are kept outside Git.
- Projects: `bahamberim-production` and `bahamberim-staging`. Both enable receiver-side scrubbing with `scrub_config={"enabled":true,"sensitive_keys":["ip_address"],"scrub_emails":true}`. GlitchTip otherwise adds an anonymized receiver-observed IP even when the SDK omits `user`; a hosted ingestion check confirmed this extra field is now `[Filtered]`.
- Budget authorized on 1 November: an additional 1,700,000 toman per 720 hours before tax (750,000 app + 950,000 database), estimated 1,870,000 with an assumed 10% tax. Tax must be confirmed on the invoice. Increasing resources needs owner approval.
- Production reporting was activated and verified on 2 November 2026 (Tehran) in [website release v24](https://github.com/AMohammadzadeh/bahamberim/releases/tag/deploy-v24), completing [#72](https://github.com/AMohammadzadeh/bahamberim/issues/72). The production project's DSN is supplied as `NEXT_PUBLIC_SENTRY_DSN` during the Docker build and retained in the runtime environment. Future builds must retain this build argument; a runtime-only variable does not enable the browser SDK. Do not use the production project for staging tests. Reporting stays off in builds without a DSN.
- Verification: the Docker staging app first delivered a scrubbed error to the pinned GlitchTip image. After rollout, the actual production website's generic server-error path produced event `7bca2d23-3a57-427f-b830-c82c8e925f55` with ten stack frames; its shipped browser instrumentation produced event `c6783643-3ebe-4152-92e3-2ee768b0323d` with two frames. Both were read back from the production project with synthetic personal data absent, IP filtered, and private request/frame fields removed. Health checks passed on both website domains. The release record contains the build provenance, retry history and validation limits; the separate image-cache permission warning is tracked in #109.

To recover GlitchTip, restart its app against the existing error-tracking database; avoid creating a second instance or changing the website database. To disable website reporting, remove its runtime `NEXT_PUBLIC_SENTRY_DSN` and rebuild without that build argument; both server and browser reporting must be checked afterward. Database restoration is a separate operation requiring owner approval.

## Database and recovery

All five migrations (`0000` through `0004`) are applied. The latest migrations add `users.notify_removed`, `users.notify_status` (NOT NULL, default true), and `push_subscriptions`. Application database initialization applies migrations.

The verified pre-change manual backup is `manual/2026-10-30T13-53-11-1793355791893.dump.tar.gz`: 10,011 bytes, completed at 13:53:14 Tehran. Liara also showed automatic daily backups. Restore has not been tested.

Previous healthy code rollback: `v22`, ID `6ae78a6011bfc441904ec959`, image `registry.c1.liara.ir/apps/6ae0716c84a8c39e561d1e4f:otc8xdonrchn`. It uses the same schema as `v24` and retains the enabled Neshan Search behavior; rolling back removes the GlitchTip application integration. A backup restore is a separate destructive operation that can lose subsequent writes and requires authorization.

The owner-authorized account linking for `ahmad` and `sepidehsemi` completed on 30 October. Their existing email-only duplicates were empty apart from sessions. Original username-account IDs, passwords, names, preferences, content, memberships, and all session rows were preserved. No further account cleanup is pending or implied.

## Domain and email

Liara DNS is authoritative through `ns1.liara.zone` and `ns2.liara.zone`; the domain is registered at Server.ir. Apex and www have working HTTPS certificates. Keep Netafraz as the mail provider on the existing E1 Iran hosting service; the noreply and support mailboxes already exist.

- SMTP: `server15c.irwebspace.com:587`, verified STARTTLS.
- Sender/authentication mailbox: `noreply@baham-berim.ir`; From: `باهم بریم <noreply@baham-berim.ir>`.
- Replies and support: `support@baham-berim.ir`. See [OTP email](otp-email.md) for template behavior.
- DNS: `mail` A `185.73.226.25`; apex MX priority 10 to `mail.baham-berim.ir`; SPF `v=spf1 mx ip4:185.73.226.0/24 include:_auxspf.axspace.com ~all`; provider DKIM at `x._domainkey`; DMARC `v=DMARC1; p=none; adkim=r; aspf=r`.

On 30 October, a real OTP from noreply reached the authorized owner's Gmail primary inbox with SPF, DKIM, and DMARC PASS; entering it authenticated successfully. Never treat SMTP acceptance as proof of inbox receipt.

## Deployment constraints and remaining work

- Preserve the active Neshan Search settings on future deploys. With this fail-closed search implementation, disabling Search without a provisioned `PLACE_SEARCH_URL` makes text search unavailable, although pin/link entry remains available. See [self-hosting](self-hosting.md) for provider changes and the outstanding Iranian-network acceptance check.
- **Before enforcing the report-only CSP:** exercise an authenticated Neshan map with its real staging key and inspect browser violations while loading tiles and using its worker/RTL plugin. Current automated browser coverage uses OSM; Neshan host/worker policy assertions alone do not verify live rendering. Keep CSP report-only until that check passes.
- Windows npm 11.6.2 can omit optional `@emnapi` lock entries required by Liara's npm 11.19.1. The repaired lockfile preserves every existing package version. If this recurs, regenerate in an isolated directory with the builder's npm version and a Linux/x64/glibc target, then inspect the diff. Linux install/build success remains the gate.
- Exclude design references and generated artifacts from uploads. Removing `design-work` from the deployment archive reduced it from 27.8 MB to 710 KB and avoided a source-transfer timeout.
- The production audit still reports GHSA-jrc7-96c5-q579 in the bundled Neshan/MapLibre SDK (two critical package entries, one underlying issue; tracked in #14). The owner accepted it temporarily on 27 October and authorized this release after sharing Neshan's guidance that official trusted styles avoid the malicious-attribution attack path. Current code fixes the Neshan style to `https://static.neshan.org/sdk/maplibre/styles/light.json` and exposes no user-supplied style or attribution option. This relies on trusted provider content and does not remediate the dependency; reassess before introducing custom styles/attribution. A dependency override alone does not replace bundled SDK code.
- Remaining: SDK remediation, the Neshan Search staging/UI acceptance checks, Sentry build-dependency advisories (#106), writable image-cache permissions (#109), optional VAPID/device delivery tests, a backup-restore exercise, and activation/verification of production reminder scheduling. A daily authenticated external workflow and completed-run heartbeat are prepared for #3 but remain disabled; follow [reminder scheduling](reminder-scheduling.md) for owner approval, secrets, independent 48-hour monitoring and live evidence gates.
