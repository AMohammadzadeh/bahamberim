# Release hand-off: redesign + notifications (2026-10-30)

For Codex, to deploy with `.agents/skills/liara-deploy/SKILL.md`. Prepared by Claude; not deployed, not pushed.

## Source
- Worktree `E:/Python Projects/BahamBerim-release`, branch `release/redesign-notifications`. Deploy from this worktree; it is clean (no uncommitted or untracked files besides build/test output that the ignore files exclude).
- Contents: `ae8829b` (the design branch work) merged with `main` at `05822cf` (the OTP email release now live), plus the end-to-end test updates and this note. The shared checkout `E:/Python Projects/BahamBerim` (branch `design/warm-tokens`) still has Codex's uncommitted `.env.example` and `docs/liara-deployment.md`; they are not part of this release.

## What changes for users
- Whole UI per `DESIGN.md`: Radix colours (light and dark), new list screen (rows, map strip that enlarges, pick-one bar, tab bar), new Welcome picture, restyled screens, copy pass.
- Create list no longer asks "who is this list for?" (the `lists.audience` column stays, unused).
- Account screen: place types row; email switches for places added, removed and status changes (other members' actions only); unsubscribe link per kind.
- Phone notifications: a test switch and a "send test notification" button on the account screen, hidden unless the server has VAPID keys. See `docs/phone-notifications.md`.

## Database (schema-changing release: back up first)
- `0003_place_notifications`: `users.notify_removed`, `users.notify_status` (boolean, default true).
- `0004_push_subscriptions`: new table `push_subscriptions` (endpoint primary key, user_id with cascade delete, p256dh, auth, created_at).
- Both only add; the live app (`05822cf`) keeps working on the new schema, so rolling back the code does not need a schema rollback.

## Configuration
- No new build arguments. Keep the existing Neshan build arguments.
- Optional, for the phone test: `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, a new pair made with `npx web-push generate-vapid-keys` (not the development pair in `.env.local`). Runtime only; merge into the existing Liara variables. Without them the phone row is hidden and everything else works.
- New dependency: `web-push` 3.6.7 (and `@types/web-push` for development).

## Checks run in the release worktree (2026-10-30)
- `npm ci`, `npm run test` (169 unit tests), `npx next typegen`, `npm run typecheck`, `npm run lint`, `npm run build`: pass.
- `npm run test:e2e`: 4 of 4 pass (main flow, wrong code / bad invite, password login, reminders).
- `npm audit --omit=dev`: the known MapLibre advisory in the Neshan SDK (GHSA-jrc7-96c5-q579), same as the live release; nothing new.
- Not run: the Linux Docker build (Liara's build is the gate).

## After deploying, please check
1. `/api/health` returns 200 `{"ok":true}` on both domains (this applies the two migrations).
2. Welcome shows the full-screen picture; sign-in and an OTP login still work (the OTP template from `05822cf` must be intact).
3. A list screen renders with the Neshan map strip; the account screen shows the new switches.
4. If VAPID keys were set: the account screen shows «اعلان روی گوشی (آزمایشی)». The owner runs the phone test from `docs/phone-notifications.md`.
5. Record the release in `docs/liara-deployment.md`.
