# OTP email

The production sender is `با هم بریم <noreply@baham-berim.ir>`. Replies and the support link go to `support@baham-berim.ir`. Both mailboxes exist on the current Netafraz hosting plan. Production connection details, verification dates, and deployment state belong in the [deployment runbook](liara-deployment.md).

## Template and configuration

`src/lib/core/login-email.ts` produces Persian RTL HTML and a matching plain-text alternative. It uses email-safe tables and inline styles, a large code, expiry text, and the app icon (`public/icons/icon-192.png`, the bookmark-and-dot logo of [ADR 0003](adr/0003-logo-bookmark-and-dot.md)). The message stays readable with images blocked and uses no scripts or web fonts.

Code length and expiry come from the authentication settings. Recipient addresses and codes are never put in URLs. The message provides a code rather than a magic link; password-reset links are not implemented.

The mailer supports optional HTML alongside plain text. SMTP authentication (`SMTP_USER` and `SMTP_PASSWORD`) and From (`SMTP_FROM`) are configured separately. Reply-To uses the `SUPPORT_EMAIL` constant from `src/lib/core/login-email.ts`. SMTP uses verified TLS. Production does not persist mail bodies or OTPs; the development outbox stores only its plain-text representation.

## Verification

Unit tests cover HTML/plain-text agreement, leading zeros, escaping, sender/authentication separation, Reply-To, and production non-persistence. The Playwright password-login scenario covers attaching a verified email to an existing username account and retaining its lists across both sign-in methods.

The production template and login were verified on 30 October 2026: a multipart message from noreply reached the authorized owner's Gmail primary inbox with SPF, DKIM, and DMARC PASS, and its code completed sign-in. Browser previews are not evidence of rendering in every email client or of future inbox delivery.
