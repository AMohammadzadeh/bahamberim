# DNS, HTTPS, and OTP checks

Use this procedure for domain/mail changes, a relevant failure, or an explicitly requested delivery check. Read current records, SMTP configuration, verified origin, and known issues from `docs/liara-deployment.md` in the release source.

Keep Liara nameservers authoritative; Netafraz provides mail on the existing renamed `baham-berim.ir` hosting service. Preserve existing noreply/support mailboxes and credentials; do not recreate them or purchase another plan for routine deployment.

1. Check `.ir` parent delegation, authoritative DNS, and public resolvers such as Cloudflare and Google. Compare apex/www routing, Liara verification/ACME, mail A/MX, SPF, DKIM, and DMARC. A dashboard entry does not establish public publication. Distinguish missing delegation from cached records; avoid promising a propagation deadline.
2. When a new domain validates, issue its apex/www certificates. Verify hostname certificates and HTTPS routes before changing `APP_URL`, then verify generated links. Keep the currently working origin until that succeeds.
3. Check SMTP sender alignment and verified TLS/STARTTLS. Preserve the configured password. Do not disable certificate checks to make delivery pass.
4. After public mail DNS resolves, send at most one OTP to an explicitly authorized address, observing provider/app limits. The owner has authorized `ahmad.mohamadzadeh@gmail.com` for this check; a new recipient requires authorization. Avoid repeated sends while DNS is missing or a prior attempt is unresolved.
5. Verify actual inbox receipt, SPF/DKIM/DMARC results, and successful OTP login. A sent-code page or SMTP acceptance is insufficient. Inspect sanitized provider rejection details on failure. The earlier 550-5.7.26 rejection accompanied public DNS NXDOMAIN and did not establish a bad SMTP password.

Record actual delivery/login evidence and remaining external blockers in the existing runbook. Do not expose OTPs or credentials in logs, screenshots, source, or messages.
