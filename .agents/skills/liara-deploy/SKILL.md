---
name: liara-deploy
description: Prepare, verify, deploy, or roll back BahamBerim on Liara. Use for release readiness, production environment changes, database migrations, custom-domain HTTPS, or Netafraz OTP delivery checks in this project.
---

# Deploy BahamBerim

Read [the current deployment runbook](../../../docs/liara-deployment.md) for infrastructure, configuration, backup, and open issues, and `gh release list --limit 5` for the latest deploys. Verify dated observations before claiming current health. A readiness review or skill edit does not authorize deployment.

## 1. Fix the release scope

- Read `AGENTS.md`, `liara.json`, `Dockerfile`, both deployment ignore files, and `package.json` scripts. Read the installed Next.js deployment guide before changing build/runtime code.
- Inspect branches, `git worktree list`, status, and diffs together. Read a supplied release handoff directly before searching chat history. If a worktree is inaccessible in the sandbox, use its Git ref from the accessible checkout rather than repeatedly retrying the same path.
- Prefer a stable, clean intended checkout. If other work is in progress, export the agreed commit with `git archive` into a unique directory outside the active checkout, then apply only identified release changes. Avoid nested snapshots that make Next.js infer the wrong workspace root. Record the source ref, included uncommitted changes, and the archive content hash.
- Liara uploads eligible local files, including untracked ones. Preserve other agents' edits; review explicit paths before staging. Continue an authorized release without asking again. New spending, destructive data changes, and email to a new recipient need their own authorization.

## 2. Fail locally before uploading

For a build-once runtime release, follow [runtime artifact preparation and rollback](references/runtime-artifacts.md).
Its helper builds frozen main locally, tests the exact non-root wrapper and inventories
the installed CLI's upload; cloud deployment only assembles the pinned runtime.
Require its completed manifest/evidence and separate rollout authorization. Source
deployments below remain available; never silently fall back to a cloud rebuild of
an artifact that failed validation.

Use the bundled helper against the exact release directory. Confirm the builder's npm version from recent build output or current configuration; `11.19.1` is the last verified value, not a permanent default.

```powershell
node .agents/skills/liara-deploy/scripts/preflight.mjs --source "<release-directory>" --npm-version 11.19.1
```

The helper uses the installed Liara CLI's actual archive implementation, including ignore-file precedence; a `.dockerignore` inspection alone does not establish what Liara uploads. It checks required source/assets/migrations, rejects known private/local paths (including `.npmrc`) and archive links, reports compressed bytes and largest files, fingerprints uploaded file contents and the lockfile, and runs a builder-version Linux/x64/glibc `npm ci --dry-run --ignore-scripts` against temporary copies of the two package files. It does not deploy, read Liara authentication, load release `.env` files, or change the release source. npm registry access may be needed; its scratch directory is automatically removed.

- Require `ok: true` and a passing Linux lockfile check before upload. `--archive-only` is an offline inventory, not evidence of Linux install compatibility. Reuse a prior Linux check only for the identical lockfile hash and builder version.
- Review eligible untracked files and the actual path inventory (`--archive-only --list-files`) against the agreed scope. The helper recognizes known paths, not every possible credential filename or experiment directory; `readyForUpload` covers archive/lock checks only, not tests, configuration, backups, or deployment authorization.
- Default archive review budget: 5 MiB, a project guardrail rather than a Liara quota. Review required growth before changing it with `--max-mib`; exclude experiments and generated output first. The last release was about 710 KB after excluding design references.
- CLI discovery: installed project package, `LIARA_CLI_ROOT` / `--cli-root`, then the existing machine fallback under `E:/Python Projects/persian_cryptogram/.release-tools/liara/node_modules/@liara/cli`. Do not install or upgrade the CLI just to locate it. The deploy entry point is its `bin/run.js`.
- On Linux lockfile failure, regenerate only in an isolated package-file directory with the matching npm version: `npm install --package-lock-only --ignore-scripts --os=linux --cpu=x64 --libc=glibc`. Compare old/new entries, existing versions, integrity, and URLs before transferring the repair. Rerun preflight; a passing Windows `npm ci` is insufficient. The dry run checks npm's cross-target resolution; the real Linux Docker build remains the gate for native dependencies.

## 3. Protect configuration and data

- Verify the account, app `baham-berim`, Docker/port `3000`, database `bahamberim-db`, and private network `bahamberim-net`. Keep database public access disabled.
- Inspect environment values privately; report presence and relevant non-secret settings. Keep auth files, connection strings, passwords, tokens, keys, OTPs, and raw API responses out of output and archives. Preserve private `DATABASE_URL`, independent `AUTH_SECRET` / `CRON_SECRET`, and SMTP credentials. Changing `AUTH_SECRET` invalidates sessions.
- Preserve the working HTTPS `APP_URL` from the runbook, `MAIL_MODE=smtp`, `PASSWORD_LOGIN=1` while users need it, and disabled development pages/mock authentication. Keep optional provider/features at their existing values unless the release calls for a change.
- For an environment update, read and merge the latest variables, write the complete intended set, verify it without exposing values, then restart/rebuild as required. A runtime variable cannot replace a missing public build argument.
- Review schema, SQL, and `drizzle/meta/_journal.json` together; check migration numbering. Starting the new app or calling health may apply migrations. Before a schema-changing release, verify a completed manual backup with timestamp, name, and nonzero size, and document compatibility with the previous app. A successful backup POST may return an empty body; check HTTP success, then inspect the backup listing. Submission alone is not completion.
- If private runtime inspection needs an app shell, prefer the installed CLI's `app:shell` in a PTY with short commands. Inspect its implementation for protocol/endpoints before writing a custom client; the exec WebSocket host need not match the general REST hostname. Keep any custom result parser independent of shell-prompt prefixes and avoid oversized single-line terminal payloads.

## 4. Validate once per unchanged source

Use the current package scripts. Baseline: `npm ci`, unit tests, `npx next typegen`, typecheck, lint, a configured production build, and `npm audit --omit=dev`. Generate route types before typechecking a fresh export. Run installs/builds sequentially or in separate directories; avoid disturbing another agent's build.

Reuse evidence only when its source, lockfile, and relevant configuration match. A packaging-only ignore change does not require rerunning unchanged application tests. A lock repair that preserves existing versions can reuse those tests, but still needs its Linux install/build and refreshed production audit. Investigate failures and advisories; record explicit acceptance of an unresolved advisory separately from remediation.

- Neshan: pass `NEXT_PUBLIC_MAP_PROVIDER` and the website key as Docker build arguments as well as runtime settings. Keep the services key server-only. Verify the services actually being enabled; a map release retaining disabled Neshan Search does not require enabling Search or repeating unrelated DNS/SMTP provisioning. Audit code bundled inside the SDK, not just npm overrides.
- E2E: inspect `scripts/e2e-server.mjs` and Playwright config first. They inherit environment and delete `.data/e2e`. Use a source export without private env files and ensure inherited env cannot select production `DATABASE_URL`; never test against production data or enable public mock auth.
- Authentication changes require `e2e/password-login.spec.ts`: registration, wrong credentials, session/account continuity, and verified email attachment. Select relevant flows for other changes. Local mock-mail tests do not verify live inbox delivery.
- If a sandbox denies Turbopack worker startup, rerun with the necessary execution permission and a fresh, task-owned test build directory. A failed sandbox cache caused the same panic outside the sandbox last time. Do not repeatedly reuse that cache or delete another agent's build/data directory.

## 5. Deploy once, observe the same operation

Use [the resumable release command](references/resumable-releases.md) for ordinary
production deployment. Run its helper from the same clean intended published-main
checkout as the frozen application source. Keep private configuration, operation
state and artifacts outside every checkout. Do not fall back to a manual upload
when validation or reconciliation refuses.

1. Complete scope, configuration, data and artifact checks above. Supply the exact
   app/project, public build settings, HTTPS verifier target, database plan and an
   acknowledged accepted-request baseline. If the old request was not retained,
   use read-only `inspect` and the reference's explicit initialization procedure;
   the owner's rollout instruction must name the complete intended settings.
2. Run `node .agents/skills/liara-deploy/scripts/release.mjs <private-config.json>`
   without production acknowledgements to prepare the concrete artifact. Review
   the returned operation UUID, frozen main SHA, configuration hash and private
   evidence. It pauses before upload. Only actual existing owner rollout authority
   permits filling `productionAuthorization` bound to those exact values and the
   preservation/initialization scope. Merge approval does not authorize rollout.
3. Resume that config to upload once and create/observe the same release. Invoke
   again at roughly 20–30 second intervals while pending; report changed milestones
   and sanitized errors. Quiet cloud stages and client timeouts do not authorize
   a duplicate deployment. Unknown upload/create intent stays stopped for
   reconciliation; never reset its private state.
4. At `release-confirmation-required`, inspect the exact READY release. Record the
   operation/source/release-ID/tag acknowledgement in `productionConfirmation`
   under the existing owner verification scope, then resume the same command.
   Set `recordAuthorization` to that operation UUID to authorize immutable closeout.

Preparation, verification and recording are separate stages of one operation. Main
advancing does not change its frozen SHA; only matching evidence can be reused.
A live-success notice explicitly says recording is pending until readback succeeds.
Ordinary deploys create no docs-only PR. Prepare anticipated runbook facts in the
feature PR, retain dated live observations until verified, and report unexpected
postdeploy factual corrections separately from live verification.

Retry a confirmed terminal failure only after its cause is addressed in an issue,
using the reference's `retryAddressed` path. That assigns a new operation UUID and
requires a new bound production acknowledgement while reusing the accepted source.
A pending or uncertain operation cannot use this retry. An addressed failure that
repeats stops automatic retries; report the exact remaining gate.

## 6. Verify the new release serves traffic

Use the explicit-target [release verifier](../../../docs/release-verifier.md) for repeatable
identity, public-route and shipped GlitchTip delivery/privacy evidence. Production invocation
requires prior owner authorization and the exact release acknowledgement; implementation or
local staging permission does not authorize production probes. Retain its sanitized JSON report.

- Require the intended release to be READY/active, then verify a release-specific route or asset. READY can briefly precede the public traffic switch. Retry transient old-route/404 results with a bounded wait (for example, up to two minutes at 5â€“10 second intervals); inspect sanitized state/logs if they persist.
- Require HTTPS `/api/health` HTTP 200 and `{"ok":true}` on active custom origins. Understand migration effects first. For a schema release, confirm the intended migration state as well.
- Open Welcome and affected sign-in routes; inspect rendered content, asset loading, and browser errors. Streamed not-found pages may return HTTP 200. Confirm `/dev/emails` renders not-found rather than exposing an outbox.
- For image QA, await `HTMLImageElement.decode()` and a nonzero rendered rectangle before the screenshot, then visually inspect it. A downloaded image or `naturalWidth > 0` alone did not guarantee the illustration had painted in the first capture.
- Exercise a safe relevant action, such as one invalid password for a nonexistent username. Use authorized successful login for secure-cookie/account continuity checks when needed. Distinguish local evidence from authenticated live behavior; create production test data only within scope.
- Read [DNS/HTTPS and OTP procedures](references/dns-email.md) only when those systems changed or failed, or when an actual delivery check was requested. Routine code deployment does not require reprovisioning verified domains/mailboxes or sending another OTP.

## 7. Recover and close out

Classify failure as source/build/runtime/migration/configuration/DNS/delivery before choosing recovery. Check the previous code's compatibility with current schema/configuration before a code rollback. A backup restore is separately authorized and can lose writes; do not improvise by deleting databases or migrations.

A deploy is an operation, not a code change. Do not open an issue, branch or PR
for ordinary deployment. The command creates or completes `deploy-v<n>` on the
exact frozen main SHA, checks the actual remote tag and notes readback, and refuses
to move a foreign tag. `live-verified` with pending closeout is not `complete`.
For `closeout-incomplete`, retain the private operation/artifact/baseline evidence
and rerun the same configuration; this retries recording without another rollout
or verification probe. A later live release does not block historical closeout.
Never put secrets in release notes.

Legacy manual releases without command state require explicit recovery: establish
the exact deployed main SHA and Liara number independently, inspect any existing
`deploy-v<n>` tag with `git ls-remote --tags origin`, and refuse a different commit.
Use `gh release create --target <exact-sha> --notes-file <private-notes-file>` only
when the record is absent; otherwise use `gh release edit --notes-file`. Read back
`tagName,targetCommitish` and the resolved remote tag (including annotated `^{}`)
before claiming complete. This is historical closeout, never permission to deploy
again. Rollbacks and database restores retain their separate authorization and
compatibility checks above and in the artifact reference.

Edit [the runbook](../../../docs/liara-deployment.md) only when a live-state fact changed (a new service, env var, domain, database setting, or recovery step), and do it inside the feature PR that introduced the change, not after the deploy. Replace obsolete pending instructions; use Git history for superseded narratives. Before removing task-owned exports, logs, and manifests, retain the durable facts and source/hash needed for reproducibility. Remove only verified owned paths; preserve private env files and local development data.

For helper changes, run `node --test .agents/skills/liara-deploy/scripts/preflight.test.mjs` with the installed Liara CLI available; set `LIARA_CLI_ROOT` when needed. Archive integration cases explicitly skip if that CLI cannot be found.
