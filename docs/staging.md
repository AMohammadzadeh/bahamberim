# Staging stack (Docker, real services)

A production-shaped copy of the app on your machine: the same `Dockerfile`, Postgres 17, and your real
third-party keys, so a change that talks to Neshan, SMTP, web-push, GlitchTip or Plausible is tested against
the real service before it reaches Liara. Caddy, the daily backup and the reminder scheduler are left out.

## Run it

```bash
cp .env.staging.example .env.staging          # once per worktree; fill in the keys you want to test
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging up -d --build
npm run smoke                                   # BASE_URL defaults to http://localhost:3100
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging logs -f app
docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging down -v   # -v drops the database
```

`.env.staging` is git-ignored. It holds real keys; never paste it into a PR or an issue.

### One stack per worktree

Two worktrees must not share a project name or a port. In each `.env.staging` set a distinct
`COMPOSE_PROJECT_NAME` (for example `bahamberim-61`) and `APP_PORT` (3100, 3101, ...). The port is
published on loopback only; set `APP_BIND=0.0.0.0` when you need to open it from a phone, and only
on a network you trust, because mock mail mode accepts a fixed sign-in code. Then
`BASE_URL=http://localhost:3101 npm run smoke`. `docker compose ls` shows what is running.

### Which keys

| Service | Variables | Staging rule |
| --- | --- | --- |
| Mail (Netafraz SMTP) | `MAIL_MODE=smtp`, `SMTP_*` | The code has no recipient allow-list. Use only your own address for sign-in, invites and lists. The low `SMTP_*_LIMIT` values in the example cap a mistake at a few mails. Default `MAIL_MODE=mock` keeps everything on `/dev/emails`. |
| Neshan maps and search | `NESHAN_API_KEY`, `NESHAN_SEARCH_API_KEY`, `NESHAN_SEARCH`, `NEXT_PUBLIC_MAP_PROVIDER`, `NEXT_PUBLIC_NESHAN_MAP_KEY` | Separate staging credentials for maps, reverse geocoding and Search; never the production keys. The browser key is a build argument: rebuild after changing it. |
| Place search (Photon / Neshan) | `PLACE_SEARCH_URL`, `NESHAN_SEARCH`, `NESHAN_SEARCH_API_KEY`, `NESHAN_API_KEY` | The Docker image runs in production mode. Empty means search unavailable unless `NESHAN_SEARCH=1` and an activated Search key are set (`NESHAN_SEARCH_API_KEY`, falling back to `NESHAN_API_KEY`); there is no public-demo fallback. `fake` uses fixtures only with `DEV_PAGES=1` and `MAIL_MODE=mock`. `--profile own-search` plus `http://photon:2322` runs your own Photon (docs/self-hosting.md). |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys`. Desktop Chrome on `localhost`, an Android emulator or a USB phone with `adb reverse`: docs/phone-notifications.md, "Test without production". An iPhone needs HTTPS (#131). |
| Scheduler | `CRON_SECRET` | `npm run smoke` only checks the route is protected. Trigger a real send by hand with `curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3100/api/cron/reminders`; it mails every user in the staging database. |

## Smoke

`scripts/smoke.mjs` prints one line per check: `PASS`, `FAIL`, `SKIP` (the key for it is not set) or `MANUAL`
(not reachable over HTTP; the line says what to click). Exit code 1 on any `FAIL`. Paste the output in the PR
under "How verified". The `verify-bahamberim` skill says when it is required.

## In CI: the `staging-smoke` job

`.github/workflows/ci.yml` runs the same stack on every PR that touches an integration file or a risky
path from the merge-pass section 2 table (migrations, auth, mail budget, `src/lib/core/**`, deploy files),
and nothing otherwise; test files alone never trigger it. `scripts/staging-smoke-gate.mjs` holds the file
map (`AREAS`) and the secret each area needs (`SECRETS`); the job fails naming any secret that is empty,
which is the owner's cue to provision the service. The secrets live in the repository's Actions settings,
never in the repo:

| Secret | Fills | Needed when the PR touches |
| --- | --- | --- |
| `STAGING_NESHAN_API_KEY` | `NESHAN_API_KEY` | search provider, map |
| `STAGING_NESHAN_SEARCH_API_KEY` | `NESHAN_SEARCH_API_KEY` (and turns `NESHAN_SEARCH=1`) | same |
| `STAGING_NESHAN_MAP_KEY` | `NEXT_PUBLIC_NESHAN_MAP_KEY` | same |
| `STAGING_SENTRY_DSN` | `SENTRY_DSN` (Compose passes it to the image as the `NEXT_PUBLIC_SENTRY_DSN` build argument) | instrumentation, scrubber, reporter |
| `STAGING_PLAUSIBLE_HOST` | `PLAUSIBLE_HOST` | analytics (once #54 lands) |

Map-link import reads public provider share data and runs through the `core` area without Neshan API keys. Changes to the search provider or map component still require their staging keys.

Mail runs in `mock` mode and VAPID keys are generated per run, so `smtp.ts` and `push-sender.ts` changes
run the stack without a secret. Migrations, auth, core and deploy changes need no secret either.

This is a build-and-configuration smoke of the stack with staging keys: it proves the image builds, boots
and the configured keys are accepted. It is not real-service verification. The job cannot send real mail
or reach a phone, and the GlitchTip and Plausible delivery probes are not in `scripts/smoke.mjs` yet, so
those stay `SKIP` or `MANUAL` lines. The manual real-service checks in `verify-bahamberim` section 6 are
still required, done on a laptop stack.

## What Docker cannot tell you

- Liara builds on Linux with its own npm version; lockfile problems (docs/liara-deployment.md) only show there.
- No HTTPS, so cookies are not `Secure`, service workers and push behave differently on a phone, and anything
  tied to the production domain (DKIM, SPF alignment, `APP_URL` in links) is only proven in production.
- Network position: Liara reaches Iranian services (Neshan, Netafraz) from inside Iran; your laptop may not,
  or may be blocked the other way. A timeout here is not proof of a bug there.
- Resources: production is 1 GB RAM / 1 CPU; Docker Desktop has more, so slow paths can hide.
- Database: fresh and empty on every `down -v`; migrations run on start. Production data shape (old rows,
  nulls) needs a restored backup, which has never been exercised (#15).
