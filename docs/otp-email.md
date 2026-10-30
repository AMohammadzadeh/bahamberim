# OTP email sender and template

Updated 30 October 2026, 01:52 Tehran. The noreply mailbox and production sender are configured; template deployment, primary-inbox delivery, email authentication, and live OTP login are verified.

## Initial sender investigation (before setup)

- DirectAdmin lists an active `support@baham-berim.ir` mailbox and the default hosting mailbox. There is no `noreply@baham-berim.ir` mailbox. The current plan shows 2 of 6 email accounts used, so it has capacity for another mailbox without an upgrade.
- Public DNS checked through 1.1.1.1: MX priority 10 points to `mail.baham-berim.ir`; SPF authorizes the existing Netafraz infrastructure; DMARC is `v=DMARC1; p=none; adkim=r; aspf=r`. These checks establish published records, not inbox delivery or DKIM signing for a new sender.
- The last recorded production configuration authenticates and sends as `support@baham-berim.ir`; production environment values were not fetched again for this investigation.
- The app supports independent `SMTP_USER` and `SMTP_FROM`. Whether Netafraz permits authenticating as support while sending as noreply is not established. Its [SMTP setup guide](https://www.netafraz.com/blog/install-wp-mail-smtp-plugin/) describes creating a mailbox and authenticating with that account. Use a dedicated noreply mailbox for the supported setup.

Activation procedure (completed):

1. Create `noreply@baham-berim.ir` in the existing DirectAdmin account. The owner must enter and save its new password in the hosting panel and Liara; never put it in source control or chat.
2. Preserve the existing environment and change `SMTP_USER=noreply@baham-berim.ir`, the corresponding `SMTP_PASSWORD`, and `SMTP_FROM=باهم بریم <noreply@baham-berim.ir>`. Keep the existing verified SMTP host, TLS, and port. Support retains its own mailbox and credentials.
3. Deploy the template changes following the deployment skill. All outbound app mail will use this configured sender; all replies route to support.
4. Send one test to an explicitly authorized address and verify the visible sender, reply destination, actual inbox receipt, SPF/DKIM/DMARC, and OTP login. SMTP acceptance alone is insufficient. No new DNS record is expected solely for a different mailbox on the same domain; verify provider signing and alignment during this test.

## Template

`src/lib/core/login-email.ts` produces Persian RTL HTML and a matching plain text alternative. The design follows the supplied Mobbin reference's white space, large code, muted supporting copy, divider, and brand/support footer. It uses BahamBerim's existing tea-glass icon. Email-safe tables and inline styles require no web fonts or scripts; the code and brand name remain readable with images blocked.

The code length and expiry come from the existing authentication settings. There is no magic link or password-settings link because those flows are not implemented here. The HTML includes no recipient address or code in URLs. Replies and the footer use `support@baham-berim.ir`, using Nodemailer's documented [Reply-To and multipart content fields](https://nodemailer.com/message).

Local preview artifacts are under `output/otp-email/`: `preview.html`, `desktop.png`, and `mobile.png`. Screenshots substitute the identical local logo asset because the sandbox browser could not fetch the image; a separate verified HTTPS HEAD request to the public image returned 200. These are browser previews, not Gmail/Outlook rendering or inbox delivery evidence.

The mock outbox retains its plain text storage, so no database migration is needed. Production still does not persist email bodies or OTPs.

## Validation

- 164 unit tests passed, including matching HTML/plain text OTP content, leading zeros, HTML escaping, sender/authentication separation, Reply-To, and production non-persistence.
- Next.js route type generation, TypeScript checking, and ESLint on all changed source/test files passed before transfer; source files were byte-checked during transfer.
- The isolated branch passed the production-build Playwright account registration, email attachment/verification, and list-continuity scenario (`e2e/password-login.spec.ts`). It used mock mail and a disposable local database, with no production database URL.
- Desktop (840 px) and phone (390 px) previews were visually inspected; phone content has no horizontal overflow. Public logo URL returned HTTPS 200.
- Initial sandbox E2E build failed while spawning a Turbopack CSS worker. A dependency junction then failed Next.js root-boundary resolution. Copying the existing dependencies into the isolated worktree and rerunning outside the sandbox passed without application/build configuration changes.

The branch is checked out in `E:/Python Projects/BahamBerim-otp-email`. Another task switched the original shared checkout to its design branch; only this task's matching changes were transferred and removed from that checkout. Deployment used uncommitted branch changes. Deployment and live verification were subsequently completed as recorded below.


## Completed live verification — 30 October 2026

Release image `q9uvg5ikji7d` / Liara v13 is live. The owner created the noreply mailbox and saved its credential privately. Verified STARTTLS authentication succeeded; SMTP_USER and SMTP_FROM now use noreply, and all other environment values were preserved. Support remains an active separate mailbox, the Reply-To address, and the footer contact.

A production OTP reached the authorized Gmail primary inbox from noreply with SPF, DKIM, and DMARC PASS. Its multipart text/HTML payload contains the new RTL template, large code, expiry, logo, and support link. The owner entered the redacted code directly; the live browser reached /lists successfully. No new test account or list was created. Both HTTPS health endpoints pass, and /dev/emails remains hidden. See the deployment runbook for source, rollout, and verification details.
