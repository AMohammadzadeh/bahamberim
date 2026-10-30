# BahamBerim (باهم بریم)

A shared "places we want to go" wishlist for friends and couples. Persian, right-to-left, phone-first web app.
Product intent: `docs/spec.md`. UI rules: `DESIGN.md`. Persian copy: `docs/ux-writing.md`.
Production state and operations: [deployment runbook](docs/liara-deployment.md).

## Run it

```bash
npm ci                 # also copies MapLibre's worker file into public/maplibre
npm run dev            # http://localhost:3000
```

No database to install: without `DATABASE_URL` the app uses an embedded Postgres (PGlite) stored in `.data/pglite`
(development only, one process at a time). Delete `.data` to start from nothing.

**Development sign-in is mocked.** No email is sent and every sign-in code is `12345`.
In development, the emails the app "sends" (sign-in codes, "a place was added", weekly reminders) are listed at
<http://localhost:3000/dev/emails>. Production defaults to SMTP and requires the credentials in `.env.example`.
The SMTP adapter verifies TLS and reserves shared hourly/daily send budgets in Postgres before sending.
Production runs on Liara at https://baham-berim.ir with working HTTPS and verified OTP email delivery.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | development server |
| `npm test` | unit tests (domain rules, against an in-memory Postgres) |
| `npm run test:e2e` | end-to-end tests: builds the app, starts it with an empty database, drives two phone-sized browsers |
| `npx next typegen` | generate route types before typechecking a fresh checkout |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:generate` | write a new SQL migration after changing `src/lib/db/schema.ts` |

The first `npm run test:e2e` needs `npx playwright install chromium` once.

## Settings (environment variables)

See `.env.example`. All have working development defaults. In production `DATABASE_URL`, `AUTH_SECRET`,
`APP_URL` and `CRON_SECRET` must be set.

## How the code is laid out

- `src/lib/core/` — **all product rules** (lists, places, visits, permissions, invites, reminders, link parsing,
  place search). Plain functions that take a database; no web code. Everything important is tested here.
- `src/lib/db/` — schema (Drizzle) and the database connection. `drizzle/` holds the generated SQL migrations,
  applied automatically when the app starts.
- `src/app/actions/` — server actions: thin wrappers that check who is asking, call `core`, and turn expected
  failures into Persian messages.
- `src/app/**` and `src/components/` — screens. Each folder matches a screen number in the Figma file.
- `e2e/` — end-to-end tests.

The place lookup sits behind one interface (`PlaceSearch` in `src/lib/core/search.ts`); swapping the provider
(for example for Neshan, if it ever allows storing places) means writing one new provider.

## Decisions worth knowing

- **Next.js 16, classic rendering.** The scaffold turned on "Cache Components"; it is switched off because almost
  every page is per-user. Pages that read nothing from the request must be made dynamic on purpose
  (see `src/app/dev/emails/page.tsx`, `src/app/api/health/route.ts`).
- **Font:** Vazirmatn, served from our own server (`src/fonts/`). Defined in one place: `src/app/fonts.ts`.
- **Maps:** MapLibre. Default: OpenStreetMap tiles from `NEXT_PUBLIC_TILE_URL` and Photon search. Neshan can be
  switched on with `NEXT_PUBLIC_MAP_PROVIDER=neshan` + `NEXT_PUBLIC_NESHAN_MAP_KEY` (map) and `NESHAN_API_KEY`
  (services). Production uses Neshan maps and reverse geocoding, with Photon search while `NESHAN_SEARCH=0`.
  We only store the place a person picks (name, address, coordinates), never Neshan's raw responses.
- **Sign-in:** real email OTP in production; username/password sign-in also remains enabled. Codes are 5 digits.
  See `docs/password-login.md` and `docs/otp-email.md`.
- **Dates** are stored as Gregorian and shown and selected through the Persian calendar UI.
- **Location** of a person is only ever kept on their own phone (used to sort search results and for "nearest").

## Not done yet

- Phone number / SMS sign-in (screens 1 and 7 in Figma are kept for it).
- Own place-search and map-tile servers are described in `docs/self-hosting.md` but have **not been run**; the app
  uses the public demo servers until they are set up.
- Phone notifications are experimental and hidden in production until VAPID keys are configured; see
  `docs/phone-notifications.md`.
- Docker Compose, Caddy, and the standalone backup script are alternative self-hosting tools that have not
  been exercised in production. Liara is the active deployment target.
- Neshan SDK advisory remediation, Neshan Search activation, backup-restore testing, and production reminder
  scheduling verification remain open; the deployment runbook tracks their current status.
