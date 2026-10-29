# Liara deployment

Updated 30 October 2026, 01:52 Tehran, after noreply setup, OTP-template deployment, and live inbox/login verification.

## Current live status — OTP email release

- Release image `q9uvg5ikji7d`, Liara `v13` / `6ae3c4c1df66f387fdc0fe68`, deployed successfully and reports READY; app `baham-berim` is ACTIVE. Previous deployment reference is `k2fax2btvfn5`; `v12` was the environment-change restart before this build.
- Source: isolated `E:/Python Projects/BahamBerim-otp-email`, branch `codex/otp-email-template`, base `0845ff7` plus the OTP HTML/plain-text template, optional mail HTML field, support Reply-To, associated tests, and configuration/documentation changes. Shared design work was excluded. Exact pre-upload file manifest: `tmp/otp-release-manifest.json` in the original checkout, canonical file-list SHA-256 `35e5347207b0916e9cecc5b7680d2b50580e7083b006e4b79ea385ad95145f4f`.
- The owner created `noreply@baham-berim.ir` on the existing Netafraz plan and saved its password in Liara. DirectAdmin confirms both noreply and support mailboxes active, with 3 of 6 email accounts used. No plan purchase, DNS change, or support-password change was needed.
- Noreply SMTP authentication passed with verified STARTTLS on `server15c.irwebspace.com:587`. Production now has `SMTP_USER=noreply@baham-berim.ir` and `SMTP_FROM=باهم بریم <noreply@baham-berim.ir>`. The latest environment was read and merged before updating; every other value was preserved and verified without printing secrets. `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1`, `APP_URL=https://baham-berim.ir`, private database, and Neshan settings remain in place.
- Clean install, 164 unit tests, route type generation, typecheck, full lint, local production build, and Liara's Linux Docker build passed. The unchanged authentication source also passed the account/email-linking Playwright scenario in the preceding validation. Public Neshan map variables were supplied as Docker build arguments. No schema or migration changed, so no schema-changing-release backup was required.
- Both apex and www HTTPS health checks returned HTTP 200 with `{"ok":true}`. The development email outbox remains inaccessible (its streamed not-found response is HTTP 200). Published MX, SPF, DKIM, and DMARC records were checked through 1.1.1.1.
- One successful production OTP request to the previously authorized `ahmad.mohamadzadeh@gmail.com` arrived in Gmail's primary inbox. Gmail headers confirm From noreply, Reply-To support, and SPF/DKIM/DMARC PASS. The multipart message contains both text/plain and text/html. Received HTML confirms RTL Persian content, large code styling, expiry text, the public brand icon, and the support mailto link. No code or credential was written to source, logs, or screenshots.
- The owner entered that code directly because Gmail's connector redacts authentication codes. The live browser reached `/lists` with no wrong-code, expired-code, or connection error, verifying actual OTP authentication. No account merge, list creation, or profile edit was performed. Session-cookie flags were confirmed in source but not separately inspected in the live response.
- The first browser submission displayed a connection error; a diagnostic request with a local-build action ID returned HTTP 409 before execution. The action ID read from the live public bundle then returned HTTP 200 / ok and generated the single received message. A fresh code-entry page completed login. No repeated email sends were made.
- Production audit still reports the previously accepted MapLibre sanitizer advisory (two critical package entries, one underlying GHSA-jrc7-96c5-q579). This email release does not remediate it. Other outstanding work remains SDK remediation and Neshan Search activation. Deployment used uncommitted branch changes; Git publication is tracked separately.

## Historical deployment record (through 28 October 2026)

Updated 28 October 2026, 21:00 Tehran, after custom HTTPS and OTP verification.

## Live status

- Release `k2fax2btvfn5` deployed successfully to app `baham-berim` with Claude's password-login, branding, map/search, and redirect-safety updates. Neshan maps and reverse geocoding are configured; Neshan Search remains disabled and Photon handles place search.
- `PASSWORD_LOGIN=1` remains enabled. `APP_URL=https://baham-berim.ir` is now active; all other environment values were preserved and verified, then the app was restarted.
- Use https://baham-berim.ir/signin for email OTP or https://baham-berim.ir/signin/password for password login. Verified email can be attached to an existing password account. There is no self-service password reset yet.
- Temporary address: https://baham-berim.liara.run (Liara default-domain availability is temporary).
- `/api/health` returned HTTP 200 with `{"ok":true}` against the private PostgreSQL database.
- Landing and sign-in pages render correctly. `/dev/emails` renders the not-found screen; streamed Next.js response has HTTP 200, so status alone is not proof of access.
- A real OTP from production reached the authorized Gmail primary inbox in two seconds. Gmail reports SPF, DKIM, and DMARC PASS. The code successfully authenticated on the custom domain and reached name onboarding. Mock login is not enabled.
- DNS is publicly available. Both `baham-berim.ir` and `www.baham-berim.ir` have ACTIVE Liara certificates and return HTTP 200 from `/api/health` with normal TLS verification.

## Infrastructure and budget

Owner approved the combined Liara cost of 2,475,000 toman per 30 days including tax, billed hourly.

- App: `baham-berim`, Docker/port 3000, Mars/basic, 1 GB RAM, 1 CPU, 10 GB disk; 1,430,000 toman per 30 days including tax.
- Database: `bahamberim-db`, PostgreSQL 17.10, Earth/silver, 512 MB RAM, 0.5 CPU, 5 GB disk; 1,045,000 toman per 30 days including tax.
- Private network: `bahamberim-net`. Database public access is disabled.
- Initial manual database backup completed at 2026-10-27 13:31:44 Tehran time (4.15 KB). Console confirms automatic daily backups. Restore has not been tested.

## Domain

`baham-berim.ir` is registered at Server.ir. Registrar confirmed saving `ns1.liara.zone` and `ns2.liara.zone`.

Liara DNS zone and both app domains are configured. Apex targets `damavand.liara.cloud`; www and Liara verification/ACME records are present. On 28 October, parent delegation and public records resolved. Refreshing Liara's checks set both domains ACTIVE with valid ACME records, and certificate provisioning completed for both. Both HTTPS health endpoints passed after the APP_URL restart. Do not replace Liara nameservers when provisioning email hosting; add mail records to the Liara zone.

## Deployment and secrets

`liara.json` selects Docker and port 3000. Docker builds standalone Next.js output on Linux and runs as the node user. The build stage inherits the dependency stage to avoid copying the large dependency tree. Ignore files exclude credentials, local data, scratch files, and build artifacts.

Liara environment contains the private `DATABASE_URL`, `APP_URL` set to the working HTTPS origin described in Live status, `MAIL_MODE=smtp`, and independent random `AUTH_SECRET` and `CRON_SECRET`. Secret values are not stored in this document or source files. Database migrations apply through application database initialization.

Deploy with the authenticated Liara CLI: `liara deploy --app baham-berim --platform docker --port 3000`.

## Netafraz OTP email

Use only a sender under `baham-berim.ir`. The owner retired Khana and explicitly authorized replacing its hosting domain. On 27 October, DirectAdmin successfully renamed `khanagame.ir` to `baham-berim.ir` on the existing E1 Iran service, without buying or upgrading hosting. The existing support mailbox was renamed to `support@baham-berim.ir`. The hosting login remains `kanagame`; the billing portal's display domain can remain stale.

The previous project's `release/accounts/MAIL_RUNBOOK.md` demonstrates authenticated SMTP from Liara to Netafraz over port 587 with STARTTLS and certificate validation. The current service configuration was verified separately; do not copy credentials or assume the previous project's server is a default.

A separate service was not purchased. The owner rejected the Bronze Lite upgrade (244,659 toman prorated; 1,001,000 per quarter including tax) because it required a server migration taking up to 24 hours.

Liara now contains `SMTP_HOST=server15c.irwebspace.com`, `SMTP_PORT=587`, `SMTP_USER=support@baham-berim.ir`, and `SMTP_FROM=Baham Berim <support@baham-berim.ir>`. The owner saved `SMTP_PASSWORD` in Liara, and production SMTP authentication was verified. Do not read or print passwords from browser snapshots or environment responses.

Mail DNS records have been copied from DirectAdmin into Liara DNS and verified publicly: `mail` A 185.73.226.25; apex MX priority 10 to mail.baham-berim.ir; apex SPF `v=spf1 mx ip4:185.73.226.0/24 include:_auxspf.axspace.com ~all`; `x._domainkey` TXT provider public key; `_dmarc` TXT `v=DMARC1; p=none; adkim=r; aspf=r`. Liara remains authoritative; do not copy the retired web/ACME records from the renamed Netafraz zone. Public delegation and SSL were verified on 28 October.

Email verification completed on 28 October at 21:00 Tehran:

1. Public MX, SPF, DKIM, and DMARC records resolve. The existing mailbox and credentials were reused.
2. One OTP sent to the owner-authorized Gmail address arrived in the primary inbox. Gmail Show original reports delivery in two seconds, SPF PASS (185.73.226.21), DKIM PASS (baham-berim.ir), and DMARC PASS.
3. Entering that code on the custom HTTPS domain authenticated successfully and reached `/onboarding/name`; no name or list data was submitted. Live cookie attributes were not separately inspected.

The SMTP adapter uses verified TLS (465 or STARTTLS 587), sanitizes provider errors, and does not store OTP mail bodies. Atomic database budgets default to 80 attempts per UTC clock hour and 400 per UTC day, alongside existing recipient OTP limits. These are fixed windows, not rolling windows; reconcile them with the provisioned provider's actual enforcement.

Netafraz's published terms state 100 messages/hour per site. Sources: https://www.netafraz.com/قوانین and https://help.netafraz.com/kb/تغییر-تنظیمات-اکانت-ایمیل-directadmin/ .

## Validation and remaining work

### Deployment on 27 October 2026 — release k2fax2btvfn5

The owner explicitly accepted the unresolved SDK advisory temporarily and requested deployment. This acceptance does not mean the vulnerability was fixed. The first Linux build failed because npm 11.19.1 required missing optional @emnapi entries that Windows npm 11.6.2 had not detected. Regenerating the lockfile in an isolated directory with npm 11.19.1 and a Linux target repaired the entries without changing existing package versions. The retry completed its Linux build, image upload, container health check, and release creation.

- Source: refreshed isolated snapshot of commit `c0afc2a` plus Claude's uncommitted application changes, Docker public-map build arguments, and the lockfile repair. Exact local manifest: `tmp/release-current-manifest.json`, canonical content SHA-256 `54850ae229731c02af406c0ff078c1383835fe44d68c9ba84299ced330f8499a`. Other agents' later edits are outside this release.
- Verification: prior 149 tests and all four E2E scenarios cover unchanged code; all 11 new redirect-safety tests passed, as did refreshed typecheck/lint. Neshan-enabled local production build and deployed Linux production build passed. Local browser inspection using disposable E2E data showed a rendered Neshan map with Persian labels, pins, required attribution, and no console errors. No production test account was created; authenticated map behavior was verified locally, not in a live account.
- Live verification: HTTPS `/api/health` returned HTTP 200 and `{"ok":true}`; app status was ACTIVE. Password sign-in rendered correctly and rejected deliberately invalid credentials with the expected generic message and no browser console errors.
- Configuration: existing environment values preserved and verified after merge. Added existing local `NESHAN_API_KEY` and `NEXT_PUBLIC_NESHAN_MAP_KEY`, set `NEXT_PUBLIC_MAP_PROVIDER=neshan`, `NESHAN_SEARCH=0`. Public map variables were explicitly supplied as Docker build arguments; the services key remains runtime-only. `PASSWORD_LOGIN=1`, `MAIL_MODE=smtp`, and temporary `APP_URL` remain in place.
- Recovery: previous release `nwkaq8d3qmqg` remains the code rollback reference; no new migration beyond the already-deployed `0002_password_login`. Completed manual backup from 23:15 Tehran is recorded below. Review configuration compatibility when rolling back.
- Independent security agent: preliminary static inspection found the live-attributes sanitizer loop and its use by attribution rendering inside the distributed SDK bundle. Its reproduction attempt was stopped by security tooling, so no working exploit against this app was demonstrated. The app uses a fixed Neshan style; attacker control of attribution remains an unproven prerequisite. Describe this distinction in the support ticket.

Remaining: SDK remediation and Neshan Search service activation. Custom-domain delegation/HTTPS and actual OTP inbox/login verification were completed on 28 October without a code deployment or migration; release `k2fax2btvfn5` was restarted to apply APP_URL. No support ticket was sent. Earlier “deployment held” notes below describe the preflight before the owner's explicit acceptance.

### Preflight on 27 October 2026, 23:21 Tehran — deployment held

Deployment skill and agent pointers were committed as `c3728bc`. Validation used an isolated snapshot under `tmp/release-c3728bc` of that commit plus Claude's uncommitted password-login, map/search, and branding changes. A SHA-256 file manifest is saved locally at `tmp/release-c3728bc-manifest.json`; neither the snapshot nor manifest is committed or uploaded. During verification, another agent changed `src/lib/next-url.ts` in the shared checkout. These results cover the snapshot, not that later change; refresh and revalidate the release source before deploying.

- All 149 unit tests passed across 15 files. Next.js route type generation, type checking, lint, and a local production build passed. Fresh snapshots require `npx next typegen` before type checking; the skill now includes it.
- All four Playwright E2E tests passed: shared-list flow, invalid OTP/invite handling, password signup with verified email attachment, and reminders/unsubscribe. These used isolated local data and mock mail, not production delivery.
- Manual backup completed: `manual/2026-10-27T23-15-13-1793130313583.dump.tar.gz`, 7,976 bytes. Existing production health returned HTTP 200 with `{"ok":true}`. Production environment was verified without printing secrets; it has no Neshan keys yet and was not changed.
- Existing local Neshan website key fetched a real basemap tile with HTTP 200 using both the temporary and custom origins. This verifies tile access, not full browser rendering. The services key returned HTTP 200 for reverse geocoding, but Search returned HTTP 485, `Api Key services not match.` Keep `NESHAN_SEARCH` disabled until provider access is enabled and verified.
- Production dependency audit found two critical entries representing one underlying MapLibre XSS advisory: the current Neshan SDK `5.24.4` and its MapLibre dependency. `5.24.4` was also the latest published SDK checked. It bundles MapLibre code, so an npm dependency override alone is not sufficient remediation. See [GHSA-jrc7-96c5-q579](https://github.com/advisories/GHSA-jrc7-96c5-q579). Resolve or demonstrably mitigate this before enabling the Neshan map.
- The Dockerfile now declares public Neshan map build arguments. No key is stored in it. This follow-up is outside the tested snapshot and still needs an actual configured build and browser verification. `NESHAN_API_KEY` must remain runtime-only; public variables must be supplied to the build explicitly.
- Google public DNS still returned NXDOMAIN (status 3) for the domain. No custom certificate or OTP inbox delivery was claimed.

No new release was deployed. The last deployed release remains `nwkaq8d3qmqg`. Release gates remaining: resolve Neshan SDK security, verify the intended map in a browser, refresh the snapshot for ongoing Claude edits, and validate the final Docker build. Search activation and custom-domain DNS are separate outstanding provider tasks.

Password-login release review (27 October): 145 tests passed across 15 files; typecheck and lint passed. The Playwright production-build scenario passed registration, wrong-password rejection, password login, verified email attachment, and preservation of lists across login methods. The deployed Linux build passed. Live password page returned HTTP 200; an invalid login returned the expected generic credentials error, confirming the action and migrated schema are functioning. No production test account was created. Production dependency audit reported zero vulnerabilities; install-time moderate advisories were in development dependencies.

Pre-migration backup completed at 22:03 Tehran time (4,776 bytes, `manual/2026-10-27T22-03-40-1793126020329.dump.tar.gz`). Migration `0002_password_login` is additive apart from relaxing the email NOT NULL constraint. Local temporary files, output PDFs, research, and icon-option drafts are now excluded from deployment archives.

The earlier SMTP release passed 111 tests across 11 files, typecheck, lint, and local and Linux Docker builds on Next.js 16.4.3. SMTP tests cover TLS, configuration failures, sanitized errors, and concurrent send budgets. See the password-login release results above for the later validation baseline.

The owner saved the mailbox password in Liara. On 27 October at 15:43 Tehran time, the production app sent one OTP to the owner-authorized Gmail address. Netafraz confirmed SMTP authentication as support@baham-berim.ir from the Liara app IP over TLS 1.3 (message ID `1xLg3e-000000005o0-1BQm`). Gmail rejected it with 550-5.7.26: SPF and DKIM did not pass. No message appeared in Gmail, including spam. Public Google DNS returned NXDOMAIN for the domain's NS, TXT, and A queries, with the .ir parent SOA. Server.ir shows the domain active, registered today, and freshly confirms ns1.liara.zone/ns2.liara.zone are saved. This is a registry/delegation availability blocker; SMTP password authentication works. Do not repeatedly send OTPs before public DNS resolves.

The DNS/SSL and email blockers recorded above were resolved on 28 October as documented in Live status. A backup restore exercise and authenticated reminder scheduling remain unverified.
