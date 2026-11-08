---
name: verify-bahamberim
description: Prove a BahamBerim change works before claiming it does. Run before every PR and before any deploy; paste the output in the PR.
---

# Verify BahamBerim

Run every step that applies. Report each command and its real result. A step you skipped is reported as skipped, with the reason. Never summarise a failing step as passing.

## Changed-path classification

CI and the installed pre-push hook use `scripts/changed-paths.mjs`. Its positive allowlist is authoritative: only selected Markdown locations qualify. Renames consider both old and new paths; deletions are classified by the deleted path. Application code, tests, scripts, configuration, dependency files, workflows, hooks, skills, unknown paths, and mixed changes use full checks. Missing Git history and empty diffs also select full checks. CI retains both required jobs, `checks` and `e2e`; each validates documentation on the lightweight path.

For documentation-only changes run:

```bash
npm run check:docs
```

Establish the path with `node scripts/changed-paths.mjs diff <base> <head>` on committed changes. Include pending edits when assessing local work; an uncommitted executable change requires full checks. The hook compares every pushed ref against local `origin/main` and uses full checks if any ref requires them. Refresh that ref before relying on local classification. CI compares the PR head against origin/main regardless of the PR target and always runs full checks on pushes to main.

For full-path changes run the static checks and unit tests below. For changes to the CI classifier, hook or workflow, also exercise both verification branches and capture actual PR run links, head SHAs, conclusions and job durations. A stacked base cannot hide executable changes from main. Before initial enablement on main, keep full CI and classifier regression evidence on the implementation PR. Track the genuine main-targeted docs-only PR demonstration in an open ready-for-human follow-up ([#128](https://github.com/AMohammadzadeh/bahamberim/issues/128)); the owner must explicitly accept that unproven docs-path gap with go on the implementation PR before merge. Draft status is not conditional on an impossible pre-enable docs run. After enablement, record the actual docs run there and close the temporary demonstration without merge. Existing cross-agent review and merge gates remain. Never use stacked-base green as that evidence.

Reuse prior application evidence only when application source, lockfile and relevant configuration are unchanged; cite its commit and command/run link, and run fresh docs validation. Required CI checks still need success on the current head. Lightweight classification never changes risky-path cross-agent review, owner-go, staging or deploy requirements; operational prose can still require those gates.

## 1. Static checks (full path)

```bash
npx next typegen && npm run typecheck && npm run lint
```

## 2. Unit tests (full path)

```bash
npm test
```

175 tests on 2026-10-30; the count only goes up. `*.pg.test.ts` files need a real PostgreSQL and are skipped locally without `TEST_DATABASE_URL` (a throwaway server, never `DATABASE_URL`); CI's `checks` job runs them, so report them as CI evidence, not local. If you changed `src/lib/core/**`, name the test file that covers the change. If no test covers it, write one first (`/tdd`).

## 3. End-to-end (any change under `src/app/**`, `src/components/**`, or copy)

```bash
npx playwright install chromium   # once per machine
npm run test:e2e
```

Builds into `.next-e2e` with mock mail, fake search and an empty PGlite database. Needs about ten minutes. Each worktree gets its own port (3100 to 3199, from the path), so two worktrees can run e2e at once; `E2E_PORT` overrides. If a test fails on wording, check `docs/ux-writing.md` before changing the test.

## 4. Look at it (any UI change)

Start `npm run dev`, sign in with code `12345`, and open the changed screen at 390 px wide in light and dark mode. Compare with the frame named in `design-work/screens.md` and the rules in `DESIGN.md`. Save a screenshot and attach it to the PR.

## 5. Migrations (any change to `src/lib/db/schema.ts`)

```bash
npm run db:generate
```

Read the generated SQL in `drizzle/`. It must be additive or guarded; dropping or renaming a column needs an owner go-ahead and a backup first (`docs/liara-deployment.md`).

## 6. External integration (any change that talks to a third-party service)

A new runtime dependency, a new env var, a new outbound hostname, or a change in how Neshan, SMTP, web-push, GlitchTip or Plausible is called. First `docker info >/dev/null 2>&1 || echo "Docker is not running"`: when it is not, report this step as skipped with that reason and stop here (do not start Docker Desktop yourself; it has exhausted this machine's memory before). Otherwise run the staging stack with real test keys (`docs/staging.md`) and the smoke check, and paste the output:

```bash
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging up -d --build
npm run smoke
```

Then do the `manual:` lines the smoke prints for the service you changed and say what you saw. If you cannot run it (no Docker, no `.env.staging`, no key for that service), write `NOT verified against the real service` in the PR's "How verified" and add the `needs-go` label; do not describe mock-mode runs as verification.

## 7. Production (after a deploy only)

```bash
curl -fsS https://baham-berim.ir/api/health
curl -fsSI https://baham-berim.ir | head -20
```

Expect `{"ok":true}` and HTTP 200. Then follow the post-deploy checks in `.agents/skills/liara-deploy/SKILL.md`.

## Reporting format

```
typecheck+lint: pass
unit: 181 passed
e2e: 4 passed (12m)
ui: screenshot attached, light+dark
migration: n/a
external: smoke 3 pass 0 fail 2 skip, Neshan reverse geocoding seen on pin screen   (or: NOT verified against the real service)
```
