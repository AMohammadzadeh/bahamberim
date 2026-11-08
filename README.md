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

- `src/lib/core/` — **all product rules** (lists, places, categories, visits, permissions, invites, pick,
  notifications, reminders, link parsing, place search, product events). Plain functions that take a database; no
  web code. Everything important is tested here.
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
- **Analytics:** our own event table, no third-party analytics
  ([ADR 0005](docs/adr/0005-first-party-product-events.md), `docs/product-events.md`).

## State of the app (2026-11-08)

Live at https://baham-berim.ir as Liara release
[deploy-v36](https://github.com/AMohammadzadeh/bahamberim/releases/tag/deploy-v36) (7 November 2026). What a
person can do there today:

- **Start:** a public welcome page with a how-it-works section and a Telegram support link (`src/app/page.tsx`);
  sign in by emailed 5-digit code or by username and password; choose a display name on first sign-in.
- **Lists:** create lists, share one by link or QR code (`src/app/l/[listId]/invite/`), join through the link,
  leave, remove members, delete a list. Who may add, edit, mark visited, delete places and invite is set per list
  (`src/app/l/[listId]/settings/`).
- **Places:** add by name search (Neshan Search, activated in deploy-v22), by pasted map link (Google Maps share
  links resolve to the chosen place since deploy-v34) or by dropping a pin; edit, move, delete and undo. Each list
  has its own categories («دسته‌بندی»), seeded with restaurant, cafe and sightseeing, which members allowed to
  edit add, rename, reorder and delete (`src/app/l/[listId]/types/`, reachable from the account screen too).
- **Deciding:** the list screen with its map strip, category and distance filters, list and map views, and
  «یکی برامون انتخاب کن» (`src/app/l/[listId]/pick/`), which picks at random among the filtered places still to
  visit, higher priority more likely.
- **Visits:** the «رفتیم» sheet records date, stars, a note and "go again"; visited places stay in their own tab
  (`src/app/l/[listId]/visited/`) and can be sent back.
- **Notifications:** email and phone (Web Push) notifications when someone else adds, removes or visits a place,
  each switched on or off per kind on one screen (`src/app/profile/notifications/`). Phone notifications reach
  Android Chrome in Iran (owner's test, #21); iPhone is untested. A weekly reminder email exists in code but its
  production scheduler is not set up (#3).
- **Around it:** install-to-home-screen suggestion, Persian privacy and terms pages linked from sign-in, welcome
  and the account screen, Telegram support and channel links on the account screen, and a branded link preview.
- **Behind it:** first-party product events, on in production since 6 November
  ([ADR 0005](docs/adr/0005-first-party-product-events.md), `docs/product-events.md`); error reports to a
  self-hosted GlitchTip.

Not live: account deletion, phone-number sign-in, the map strip's "could not load" state, an own place-search or
map-tile server. Merged to `main` after deploy-v36 and not yet released: a save that would overwrite another
member's newer edit of the same place is refused (#195).

Open work is the [GitHub issues](https://github.com/AMohammadzadeh/bahamberim/issues), with the roadmap in
[#44](https://github.com/AMohammadzadeh/bahamberim/issues/44). Production operations: the
[deployment runbook](docs/liara-deployment.md). How the two coding agents share the repo: `AGENTS.md`, "Working
agreement".
