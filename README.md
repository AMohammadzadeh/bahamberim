# BahamBerim (با هم بریم)

A shared "places we want to go" wishlist for friends and couples. Persian, right-to-left, phone-first web app.
Product intent: `docs/spec.md`. UI rules: `DESIGN.md` (Figma index and design records: `design-work/`). Persian copy: `docs/ux-writing.md`.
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
| `node scripts/build-radix-colors.mjs` | regenerate `src/app/radix-colors.css` from the Radix scales in `scripts/radix/` |
| `node scripts/build-icons.mjs` | regenerate the app icons in `public/icons/` |
| `node scripts/build-logotype.mjs` | regenerate the logotype and lockups in `public/brand/` |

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
- `src/app/**` and `src/components/` — screens, styled only with the role tokens in `src/app/globals.css`. Which Figma frame each one follows: `design-work/screens.md`.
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
  (reverse geocoding), plus optional `NESHAN_SEARCH_API_KEY` (Search; falls back to `NESHAN_API_KEY`).
  Search requires `NESHAN_SEARCH=1` and an activated key when no Photon URL is configured.
  We only store the place a person picks (name, address, coordinates), never Neshan's raw responses.
- **Sign-in:** real email OTP in production; username/password sign-in also remains enabled. Codes are 5 digits.
  See `docs/password-login.md` and `docs/otp-email.md`.
- **Dates** are stored as Gregorian and shown and selected through the Persian calendar UI.
- **Location** of a person is only ever kept on their own phone (used to sort search results and for "nearest").

## Not done yet

Open work is tracked as [GitHub issues](https://github.com/AMohammadzadeh/bahamberim/issues); start from the pinned
roadmap issue. How the two coding agents share the repo: `AGENTS.md`, "Working agreement". The list below is the
state on 30 October 2026 and is kept as background; the issues are authoritative. Production operations (backups,
releases, provider settings) are tracked in the [deployment runbook](docs/liara-deployment.md).

Product
- Privacy policy and terms of use: short Persian pages linked from sign-in and the account screen, matching what the
  app stores and who sees it; a way to delete one's account and data (not built); a named privacy contact (owner's
  decision); review by someone qualified before the public launch.
- Phone number / SMS sign-in (screens drawn in Figma; needs an SMS provider and a way to link a phone to an
  existing account).
- Phone notifications are a test only and hidden until VAPID keys are configured. Next: a real Android and iPhone
  test from inside Iran (`docs/phone-notifications.md`); if they arrive, send them for the same events as the emails.
- The map strip's "map could not load" state is designed (DESIGN.md) but not built.
- `lists.audience` is unused since the create-list question was removed; drop it in a later migration if wanted.

Maps and place search
- Neshan Search needs activation through a Neshan support ticket; production must configure its own Photon URL
  or enable activated Neshan Search. Without either, search fails closed; link/pin entry remains available.
  See [provider activation gates](docs/self-hosting.md#place-search-from-openstreetmap-optional-provider).
- Reading coordinates from pasted Neshan and Balad share links is automatic access to their sites, which Neshan's
  terms forbid; get written permission or stop reading those links (Google Maps links are unaffected).
- Check map and search loading on a real phone inside Iran. Own place-search and map-tile servers are described in
  `docs/self-hosting.md` but have **not been run**.

Design
- Logo: decided (a bookmark pointing at a dot, and the name in Lalezar beside it,
  [ADR 0003](docs/adr/0003-logo-bookmark-and-dot.md)); used for the app icon, favicon, link preview and emails. The
  lockup files are in `public/brand/`; the sign-in screens still show no mark.
- Figma: turn the repeated pieces (button, chip, row, field, sheet, top and tab bars) into components used by every
  screen; draw the screens built without a design (per-rule permission menu, edit place, tablet and laptop layouts,
  a landing page for visitors); check the main screens in dark mode; decide whether to delete the stale Page 1.

Alternative hosting
- Docker Compose, Caddy, and the standalone backup script are alternative self-hosting tools that have not been
  exercised in production. Liara is the active deployment target.
