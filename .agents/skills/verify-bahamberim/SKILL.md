---
name: verify-bahamberim
description: Prove a BahamBerim change works before claiming it does. Run before every PR and before any deploy; paste the output in the PR.
---

# Verify BahamBerim

Run every step that applies. Report each command and its real result. A step you skipped is reported as skipped, with the reason. Never summarise a failing step as passing.

## 1. Static checks (always)

```bash
npx next typegen && npm run typecheck && npm run lint
```

## 2. Unit tests (always)

```bash
npm test
```

175 tests on 2026-10-30; the count only goes up. If you changed `src/lib/core/**`, name the test file that covers the change. If no test covers it, write one first (`/tdd`).

## 3. End-to-end (any change under `src/app/**`, `src/components/**`, or copy)

```bash
npx playwright install chromium   # once per machine
npm run test:e2e
```

Builds into `.next-e2e` with mock mail, fake search and an empty PGlite database. Needs about ten minutes. If a test fails on wording, check `docs/ux-writing.md` before changing the test.

## 4. Look at it (any UI change)

Start `npm run dev`, sign in with code `12345`, and open the changed screen at 390 px wide in light and dark mode. Compare with the frame named in `design-work/screens.md` and the rules in `DESIGN.md`. Save a screenshot and attach it to the PR.

## 5. Migrations (any change to `src/lib/db/schema.ts`)

```bash
npm run db:generate
```

Read the generated SQL in `drizzle/`. It must be additive or guarded; dropping or renaming a column needs an owner go-ahead and a backup first (`docs/liara-deployment.md`).

## 6. External integration (any change that talks to a third-party service)

A new runtime dependency, a new env var, a new outbound hostname, or a change in how Neshan, SMTP, web-push, GlitchTip or Plausible is called. Run the staging stack with real test keys (`docs/staging.md`) and the smoke check, and paste the output:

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
