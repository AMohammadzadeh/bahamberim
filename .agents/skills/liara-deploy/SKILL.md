---
name: liara-deploy
description: Prepare, verify, deploy, or roll back BahamBerim on Liara. Use for release readiness, production environment changes, database migrations, custom-domain HTTPS, or Netafraz OTP delivery checks in this project.
---

# Deploy BahamBerim

Run commands from the repository root. Read [the deployment runbook](../../../docs/liara-deployment.md) first for the last recorded release, infrastructure, configuration, and unresolved work. Treat dated results as historical evidence; verify live state before claiming it is healthy.

## 1. Establish the release scope

- Read root `AGENTS.md`, `liara.json`, `Dockerfile`, `.dockerignore`, `.liaraignore`, and current `package.json` scripts. Read the installed Next.js deployment documentation before changing build or runtime code.
- Inspect `git status --short`, staged and unstaged diffs, and recent commits. Multiple agents share this checkout. Identify the intended changes and ensure other agents are not modifying the release source during packaging. Use an agreed stable snapshot when concurrent work continues.
- Liara deploys the local directory, including eligible uncommitted and untracked files. A commit ID alone does not describe a dirty deployment. Record included changes; do not silently deploy unrelated work. Do not use `git add .`, reset other work, or commit another agent's changes without authorization.
- Confirm the target is app `baham-berim`, Docker, port `3000`, database `bahamberim-db`, private network `bahamberim-net`. Never substitute the retired Khana app/domain.
- Continue an authorized deployment without asking again. Obtain authorization before new spending, destructive data operations, or sending email to a new recipient. Do not turn a request for documentation or a readiness review into a deployment.

## 2. Check configuration and data safety

- Inspect production environment values privately; report only presence and non-secret settings. Never print full environment/API responses, auth files, connection strings, passwords, tokens, or OTPs. Keep them out of Git, archives, logs, screenshots, and this skill.
- Preserve private `DATABASE_URL`, independent `AUTH_SECRET` and `CRON_SECRET`, and SMTP credentials. Keep database public access disabled. Changing `AUTH_SECRET` invalidates sessions.
- Use `MAIL_MODE=smtp` in production; no mock OTP or development outbox. Check development pages are disabled. Keep `PASSWORD_LOGIN=1` while existing users rely on it. Read current code for any additional flags and public build-time variables; runtime changes cannot replace a required rebuild.
- Set `APP_URL` to the working public HTTPS origin. The recorded temporary origin is `https://baham-berim.liara.run`; switch to `https://baham-berim.ir` only after its certificate and routes work.
- When updating Liara environment through an API, read and merge the existing variables first. The update may replace the whole set. Verify the intended changes without exposing values; restart/redeploy as required.
- Review SQL migrations, schema, and `drizzle/meta/_journal.json` together. Avoid duplicate migration numbers across agents. Application database initialization applies migrations, so starting the new release or checking health can change production data.
- Before a schema-changing release, create a manual backup and verify its completion, timestamp, name, and nonzero size. A submitted backup request is insufficient. Assess whether the previous app works with the new schema; record a recovery plan. Never run local tests against production or assume a code rollback reverses a migration.
- Verify ignore files exclude `.env*`, `deploy.env*`, local databases, backups, credentials, scratch/output files, dependencies, and test/build artifacts while retaining runtime migrations and required assets.

## 3. Validate the exact source being deployed

Use current package scripts. The baseline is:

```powershell
npm ci
npm run test
npx next typegen
npm run typecheck
npm run lint
npm run build
npm audit --omit=dev
```

Run these sequentially or isolate their work directories; builds and installs can disturb other agents. Investigate failures and production advisories before deployment. Never bypass failures merely because an earlier release passed. Reuse successful checks only when they cover the unchanged release source.

Generate route types before type checking a fresh snapshot; `PageProps` depends on Next.js-generated types. For Neshan releases, verify the services key separately for reverse geocoding and search, and test the website key with the intended domain. Pass public map variables as Docker build arguments as well as configuring the runtime; keep `NESHAN_API_KEY` server-only. Audit the SDK's bundled MapLibre too: overriding its npm dependency does not replace code already bundled in the distributed SDK.

If Linux `npm ci` reports missing optional dependencies despite a passing Windows install, regenerate the lockfile in an isolated directory using the builder's npm version and Linux target. Review version changes before copying it back. Windows npm 11.6.2 missed entries required by the Liara npm 11.19.1 build; the Linux build remains the deployment gate. Record explicit user acceptance of an unresolved advisory separately from test results; acceptance is not remediation.

For authentication changes, run `npx playwright test e2e/password-login.spec.ts`; for other user-flow changes, select the relevant E2E tests. Inspect `scripts/e2e-server.mjs` and Playwright configuration first: the helper deletes `.data/e2e` and inherits environment variables. Ensure neither the process environment nor loaded env files provide a production `DATABASE_URL`. Use isolated test data and output paths; never enable mock authentication on the public app to test it.

Check signup/login, rejection of wrong credentials, session behavior, and account/list continuity when authentication changes. For email attachment changes, verify password and OTP reach the same account. Local E2E passes do not establish live inbox delivery.

## 4. Deploy and observe rollout

Use the authenticated Liara CLI from the repository root:

```powershell
liara deploy --app baham-berim --platform docker --port 3000 --no-app-logs --message "Describe this release"
```

If `liara` is unavailable, check the existing local CLI at `E:\Python Projects\persian_cryptogram\.release-tools\liara\node_modules\@liara\cli\bin\run.js` and invoke it with `node` and the same arguments. This is a machine-specific fallback, not a project dependency. Do not install or upgrade tooling unnecessarily.

Verify the account and app before deploying. Local CLI authentication is stored outside the repo; never display its contents. Wait for the Linux Docker build and release rollout. Dependency-layer saving and image pushes can be quiet for minutes; inspect the existing operation instead of starting duplicate deploys. Record the release ID and build result. A successful upload is not a successful rollout.

## 5. Verify production

- Wait for the intended release to serve traffic; brief old-route/404 responses may occur during rollout. Check release status and sanitized logs if it does not settle.
- Request `/api/health` on the active HTTPS origin and require HTTP 200 with `{"ok":true}`. This includes a database check; understand migration effects before requesting it.
- Open the landing page and intended sign-in route. Check rendered content and browser errors, not status alone: streamed Next.js not-found pages can return 200.
- Exercise a safe relevant action. An invalid password attempt can verify the live action without creating an account. Create production test data only within the user's authorized scope; use local E2E for destructive or broad test scenarios.
- Check secure session cookies after an authorized successful login, asset loading, and generated invite/email origins when affected. Verify development email pages do not expose messages or mock codes.
- Distinguish verified live behavior, local-only evidence, and pending external dependencies in the result.

## 6. DNS, HTTPS, and OTP checks when relevant

Keep Liara nameservers authoritative; Netafraz provides mail only. The existing hosting was renamed to `baham-berim.ir`; do not recreate it or purchase another plan. Use the runbook for expected records and SMTP settings.

1. Check `.ir` parent delegation, authoritative records, and public resolvers such as Cloudflare and Google. Compare apex/www routing, Liara verification and ACME records, mail A/MX, SPF, DKIM, and DMARC. A record present in the dashboard does not prove public DNS publication. Diagnose missing delegation separately from cached answers; do not promise a propagation deadline.
2. Once Liara domain validation succeeds, issue certificates for apex and www. Verify valid hostname certificates and HTTPS responses on both. Only then update `APP_URL` and verify generated links.
3. Confirm SMTP host/port, sender alignment, and verified STARTTLS/TLS. Never disable certificate checking to make delivery pass. Preserve the configured mailbox password.
4. Send one OTP to an explicitly authorized address after public mail DNS resolves. The owner previously authorized `ahmad.mohamadzadeh@gmail.com` for this check. Respect app/provider rate limits and avoid repeated sends while DNS is missing.
5. Verify actual inbox receipt, SPF/DKIM/DMARC results, and successful OTP login. Inspect sanitized provider rejection details if it fails. SMTP acceptance and a “code sent” page are insufficient. The recorded Gmail rejection was 550-5.7.26 while public DNS returned NXDOMAIN; do not treat that as a bad SMTP password.

## 7. Recovery and handoff

If the new release fails, identify whether the fault is build, runtime, migration, configuration, DNS, or delivery. Use Liara's previous healthy release only after checking compatibility with the current schema and configuration. A backup restore is a separate destructive operation requiring authorization; it can lose writes made after the backup. Never delete the database or remove migrations as an improvised rollback.

Update `docs/liara-deployment.md` with the timestamp, source/dirty-tree scope, release ID, checks performed, backup evidence, configuration changes without secrets, and remaining blockers. Replace stale pending instructions when completed. Report the working URL, verified outcome, and any limitation. If asked to commit, stage only the agreed files and report the commit; pushing is a separate action.
