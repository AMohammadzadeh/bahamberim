# Liara deployment

Updated 27 October 2026, after successful deployment.

## Live status

- Release `nwkaq8d3qmqg` deployed successfully to app `baham-berim` with username/password authentication.
- `PASSWORD_LOGIN=1` and `APP_URL=https://baham-berim.liara.run` are set for temporary use while custom-domain DNS is pending. Restore `APP_URL=https://baham-berim.ir` only after its HTTPS works; keep password login enabled until its users have a verified alternative.
- Use https://baham-berim.liara.run/signin/password . Registration works without email; verified email can be attached to the same account later. There is no self-service password reset yet.
- Temporary address: https://baham-berim.liara.run (Liara default-domain availability is temporary).
- `/api/health` returned HTTP 200 with `{"ok":true}` against the private PostgreSQL database.
- Landing and sign-in pages render correctly. `/dev/emails` renders the not-found screen; streamed Next.js response has HTTP 200, so status alone is not proof of access.
- SMTP credentials are configured and verified by a real application send from Liara. Email sign-in remains blocked by public DNS: Gmail rejected the test because SPF and DKIM could not authenticate the new domain. Mock login is not enabled.
- Custom-domain DNS propagation and HTTPS issuance remain pending.

## Infrastructure and budget

Owner approved the combined Liara cost of 2,475,000 toman per 30 days including tax, billed hourly.

- App: `baham-berim`, Docker/port 3000, Mars/basic, 1 GB RAM, 1 CPU, 10 GB disk; 1,430,000 toman per 30 days including tax.
- Database: `bahamberim-db`, PostgreSQL 17.10, Earth/silver, 512 MB RAM, 0.5 CPU, 5 GB disk; 1,045,000 toman per 30 days including tax.
- Private network: `bahamberim-net`. Database public access is disabled.
- Initial manual database backup completed at 2026-10-27 13:31:44 Tehran time (4.15 KB). Console confirms automatic daily backups. Restore has not been tested.

## Domain

`baham-berim.ir` is registered at Server.ir. Registrar confirmed saving `ns1.liara.zone` and `ns2.liara.zone`.

Liara DNS zone and both app domains are configured. Apex targets `damavand.liara.cloud`; www and Liara verification/ACME records are present. At 10:01 UTC, Liara still reported both domains pending, with invalid routing/ACME checks. Recheck after delegation propagates, then issue SSL for apex and www and verify HTTPS health. Do not replace Liara nameservers when provisioning email hosting; add mail records to the Liara zone.

## Deployment and secrets

`liara.json` selects Docker and port 3000. Docker builds standalone Next.js output on Linux and runs as the node user. The build stage inherits the dependency stage to avoid copying the large dependency tree. Ignore files exclude credentials, local data, scratch files, and build artifacts.

Liara environment contains the private `DATABASE_URL`, `APP_URL=https://baham-berim.ir`, `MAIL_MODE=smtp`, and independent random `AUTH_SECRET` and `CRON_SECRET`. Secret values are not stored in this document or source files. Database migrations apply through application database initialization.

Deploy with the authenticated Liara CLI: `liara deploy --app baham-berim --platform docker --port 3000`.

## Netafraz OTP email

Use only a sender under `baham-berim.ir`. The owner retired Khana and explicitly authorized replacing its hosting domain. On 27 October, DirectAdmin successfully renamed `khanagame.ir` to `baham-berim.ir` on the existing E1 Iran service, without buying or upgrading hosting. The existing support mailbox was renamed to `support@baham-berim.ir`. The hosting login remains `kanagame`; the billing portal's display domain can remain stale.

The previous project's `release/accounts/MAIL_RUNBOOK.md` demonstrates authenticated SMTP from Liara to Netafraz over port 587 with STARTTLS and certificate validation. Obtain the actual host and credentials for this new service; the previous server is not a configuration default.

A separate service was not purchased. The owner rejected the Bronze Lite upgrade (244,659 toman prorated; 1,001,000 per quarter including tax) because it required a server migration taking up to 24 hours.

Liara now contains `SMTP_HOST=server15c.irwebspace.com`, `SMTP_PORT=587`, `SMTP_USER=support@baham-berim.ir`, and `SMTP_FROM=Baham Berim <support@baham-berim.ir>`. The owner must supply the mailbox password as `SMTP_PASSWORD`; a blank unsaved row is prepared in the Liara settings UI. The mailbox password form is open in DirectAdmin if a reset is needed. Do not read or print entered passwords from browser snapshots.

Mail DNS records have been copied from DirectAdmin into Liara DNS and verified by API readback: `mail` A 185.73.226.25; apex MX priority 10 to mail.baham-berim.ir; apex SPF `v=spf1 mx ip4:185.73.226.0/24 include:_auxspf.axspace.com ~all`; `x._domainkey` TXT provider public key; `_dmarc` TXT `v=DMARC1; p=none; adkim=r; aspf=r`. Liara remains authoritative destination; do not copy the retired web/ACME records from the renamed Netafraz zone. Public delegation and SSL are still pending at the latest check.

After provisioning:

1. Create a dedicated mailbox under `baham-berim.ir` and obtain its SMTP configuration.
2. Add the provider's MX, SPF and DKIM records to Liara DNS, and configure DMARC for this domain.
3. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in Liara; redeploy/restart to apply.
4. Send a test only to an explicitly authorized recipient. Verify inbox receipt, SPF/DKIM/DMARC, OTP sign-in, and secure session cookies on the custom HTTPS domain.

The SMTP adapter uses verified TLS (465 or STARTTLS 587), sanitizes provider errors, and does not store OTP mail bodies. Atomic database budgets default to 80 attempts per UTC clock hour and 400 per UTC day, alongside existing recipient OTP limits. These are fixed windows, not rolling windows; reconcile them with the provisioned provider's actual enforcement.

Netafraz's published terms state 100 messages/hour per site. Sources: https://www.netafraz.com/قوانین and https://help.netafraz.com/kb/تغییر-تنظیمات-اکانت-ایمیل-directadmin/ .

## Validation and remaining work

Password-login release review (27 October): 145 tests passed across 15 files; typecheck and lint passed. The Playwright production-build scenario passed registration, wrong-password rejection, password login, verified email attachment, and preservation of lists across login methods. The deployed Linux build passed. Live password page returned HTTP 200; an invalid login returned the expected generic credentials error, confirming the action and migrated schema are functioning. No production test account was created. Production dependency audit reported zero vulnerabilities; install-time moderate advisories were in development dependencies.

Pre-migration backup completed at 22:03 Tehran time (4,776 bytes, `manual/2026-10-27T22-03-40-1793126020329.dump.tar.gz`). Migration `0002_password_login` is additive apart from relaxing the email NOT NULL constraint. Local temporary files, output PDFs, research, and icon-option drafts are now excluded from deployment archives.

111 tests pass across 11 files. Typecheck and lint pass. Local production build and deployed Linux Docker build passed on Next.js 16.4.3. Live health and production page checks passed. SMTP tests cover TLS, configuration failures, sanitized errors, and concurrent send budgets.

The owner saved the mailbox password in Liara. On 27 October at 15:43 Tehran time, the production app sent one OTP to the owner-authorized Gmail address. Netafraz confirmed SMTP authentication as support@baham-berim.ir from the Liara app IP over TLS 1.3 (message ID `1xLg3e-000000005o0-1BQm`). Gmail rejected it with 550-5.7.26: SPF and DKIM did not pass. No message appeared in Gmail, including spam. Public Google DNS returned NXDOMAIN for the domain's NS, TXT, and A queries, with the .ir parent SOA. Server.ir shows the domain active, registered today, and freshly confirms ns1.liara.zone/ns2.liara.zone are saved. This is a registry/delegation availability blocker; SMTP password authentication works. Do not repeatedly send OTPs before public DNS resolves.

Pending: public domain delegation and SSL, successful inbox delivery/authentication and OTP login verification after DNS becomes available, backup restore exercise, and authenticated reminder scheduling if desired. SMTP password is no longer pending; the earlier handoff instructions above are historical. Username/password sign-in is available now on the temporary HTTPS address; email OTP remains blocked by DNS.
