# Figma file and screen index

Rules live in [DESIGN.md](../DESIGN.md); this file says where each designed screen is in Figma and in the code.

## Figma
- File `pGqwXTsLhaGIUNlkD9zw9l`. Pages, in order:
  - **"Current app" (326:2)**: the app as it is live, one frame per screen and state in the order a person meets them, Light on the top row and Dark below (the same frames with the "DESIGN.md" collection set to Dark). Matches production release `deploy-v40` (`main` 69d6ff2); each frame was checked against a 390-wide screenshot of the running app on 2026-11-11 (#252). Start here.
  - "DESIGN.md · screens" (89:2): the "Components" frame (90:2; Button outline/quiet/danger/disabled, Chip on/off, Field, Toggle, Seat, Welcome/Step) and the live screens that are not yet on "Current app" (listed under Screens below; not re-checked in #252).
  - "Archive" (326:3): superseded frames, explorations and decision rounds, one section per round and date: first DESIGN.md screen set (348:1108), #69 share and delete options (348:1110), #198 categories options (348:1112), Leaks · 2026-11-08 with Want rounds 5 and 6 and «بریم» round 7 (241:148), logo explorations before `docs/adr/0003-logo-bookmark-and-dot.md` (348:1114). Do not build from it.
  - "Archive · first warm-palette designs · 2026-10-28" (0:1): the first designs, kept as their own page because their comment pins are fixed to page positions. "Logo" (143:2) is empty; its frames are in "Archive".
- Variables: collection "DESIGN.md", modes Light (77:0) and Dark (126:0), Radix Colors 3.0 values. Key ids: bg 77:3, text 77:5, text-secondary 77:6, divider 77:7, fill 77:8, accent 77:10, on-accent 77:11, danger 77:12, ok 77:13, type tints 113:103–108, list colours 126:2–7 and 260:219–224, map water 126:8, accent-solid 126:9. Stale, not deleted (owner's call): the collections Color, Radius, Spacing and "Explore · Tea house".
- Logo owner rules (from the archived explorations): no heart shapes; every changed detail needs a reason; the owner leans towards the name itself as the logo, playful and flowing (like Weverse or Bloom).

## Illustration
- Welcome picture: made with the Weave tool «BahamBerim illustration style» (https://app.weavy.ai/tool/iECA80wetMXYUlxrWeaiY3; style text, reference images, Nano Banana 2.1, 2K, 4:5). Runs from Claude need a paid Weave plan, so they are run in the Weave web app.
- Source: `art/welcome-neighbourhood-v3.png` (1856 × 2304). The app serves `public/welcome.webp` (1080 wide, WebP). Reference photos and their licences: `art/ref/SOURCES.md`.

## Current app (page 326:2)
| # | Screen and state | Light | Dark | Code |
|---|---|---|---|---|
| 01 | Welcome (first screen) | 326:838 | 345:164 | `src/app/page.tsx` (signed out) |
| 01b | Welcome · below the first screen (steps, policy and support links) | 326:846 | 345:172 | `src/app/page.tsx` |
| 02 | Sign in (email; password link, `PASSWORD_LOGIN=1` in production) | 326:857 | 345:183 | `src/app/signin/page.tsx`, `email-form.tsx` |
| 03 | Email code | 326:879 | 345:199 | `src/app/signin/code` |
| 04 | Onboarding · name | 326:904 | 345:221 | `src/app/onboarding/name` |
| 05 | My lists · empty | 326:910 | 345:227 | `src/app/lists/page.tsx` (no lists) |
| 06 | My lists | 326:935 | 345:253 | `src/app/lists/page.tsx` |
| 07 | Create list | 326:986 | 345:306 | `src/app/lists/new` |
| 08 | List · empty | 326:1006 | 345:330 | `src/app/l/[listId]/page.tsx` |
| 09 | List · 1 member | 326:1038 | 345:375 | `src/app/l/[listId]/page.tsx`, `src/components/place-card.tsx`, `src/components/wants.tsx`, `src/components/seat.tsx` |
| 10 | List · 2 members | 326:1165 | 345:507 | same |
| 11 | List · 4 members | 326:1306 | 345:653 | same |
| 12 | List · filter, no results | 326:1452 | 345:804 | `src/app/l/[listId]/page.tsx` |
| 13 | Filter sheet | 326:1506 | 345:864 | `src/app/l/[listId]/filter-sheet.tsx` |
| 14 | Add place | 326:1681 | 345:1041 | `src/app/l/[listId]/add` (`add-hub.tsx`) |
| 15 | Place details | 326:1734 | 345:1080 | `src/app/p/[placeId]/page.tsx`, `src/components/wants.tsx` |
| 16 | Edit place (the top row opens the pin screen, no visible change at rest; #248) | 326:1806 | 345:1152 | `src/app/p/[placeId]/edit`, `src/components/place-form.tsx` |
| 17 | Edit place · no spot yet («افزودن موقعیت», #248) | 326:1836 | 345:1187 | same, `src/components/info-row.tsx` (`NoSpotRow`) |
| 18 | Pin screen | 326:1866 | 345:1224 | `src/app/l/[listId]/add/pin`, `src/app/p/[placeId]/location`, `src/components/pin-screen.tsx` |
| 19 | Visit sheet | 326:1888 | 345:1253 | `src/components/visit-sheet.tsx` |
| 20 | Place visited | 326:1978 | 345:1351 | `src/app/p/[placeId]/page.tsx`, `visit-list.tsx` |
| 21 | Pick one | 326:2052 | 345:1449 | `src/app/l/[listId]/pick` |
| 22 | Invite | 326:2080 | 345:1477 | `src/app/l/[listId]/invite` |
| 23 | Join | 326:2101 | 345:1505 | `src/app/join/[token]` |
| 24 | List settings | 326:2131 | 345:1533 | `src/app/l/[listId]/settings` |
| 25 | Profile | 326:2210 | 345:1620 | `src/app/profile` |

Overview of the page as of 2026-11-11: `current-app.png`. Example data is illustrative: rows show no distance because the app shows one only after «نزدیک‌ترین‌ها به من»; map areas are drawn, not live tiles.

## Other live screens (page "DESIGN.md · screens", not re-checked in #252)
| Screen | Figma node | Code |
|---|---|---|
| Sign in (password) | 92:93 (its note 92:115 still says the flag is off in production; it is on) | `src/app/signin/password` (flag `PASSWORD_LOGIN`) |
| Sign in (phone), later | 92:116 | not built |
| SMS code, later | 92:143 | not built |
| Notifications | 185:104 (states: nothing set up 185:174, blocked on the phone 185:194, iPhone not installed 185:242, dark 185:293) | `src/app/profile/notifications` |
| Manage types | 93:198 | `src/app/l/[listId]/types` |
| Error (full page) | 93:246 | `src/app/error.tsx` |
| Unsubscribe | 93:253 | `src/app/unsubscribe` |
| List screen (map enlarged) | 78:2 | `src/app/l/[listId]/map-tab.tsx` (`?tab=map`) |
| State: loading | 85:2 | `src/app/loading.tsx` |
| State: place without location | 85:380 | list page |
| State: map failed | 85:506 | not built |
| Visited history | 94:238 | `src/app/l/[listId]/visited` |
| Delete confirm | 94:344 | `src/app/p/[placeId]/place-actions.tsx` |
| No results (search) | 95:112 | `src/app/l/[listId]/add` |
| Paste link | 95:156 | `src/app/l/[listId]/add/link` |
| Permission picker | 97:171 | `src/app/l/[listId]/settings` |
| Errors: wrong code 105:107, expired invite 105:143, search failed 105:149, location denied 105:206 | 105:107 … | sign-in, join, add, pin |

## «بریم» · round 7 (#232, #240), archived
The design round behind the seats, now in "Archive", section 241:148. Every frame is 390 wide with a Dark copy; round 5 and round 6 Want frames sit in the same section under "Superseded …" (294:498). Frame row order is not the spec; `orderByWants` in `src/lib/core/wants.ts` is (#240 product decision). The live result is on "Current app" (09–11, 13, 15, 21).

| # | Frame | Light | Dark |
|---|---|---|---|
| A1 | List · 1 member (strong seat; dashed + seat invites) | 295:498 | 298:1247 |
| A2 | List · 2 members · first visit, no «بریم» yet (first-open cue) | 295:699 | 298:1374 |
| A3 | List · 2 members · your tap completes agreement | 295:920 | 298:1514 |
| A4 | List · 2 members · second tap, «حتماً بریم» | 295:1145 | 298:1657 |
| A5 | List · 2 members · next load, new order | 295:1371 | 298:1800 |
| A6 | List · 4 members («همه», one seat and «+N», strong seat) | 295:1593 | 298:1941 |
| A7 | List · 4 members · your tap completes agreement | 295:1823 | 298:2087 |
| A8 | List · 10 members (three seats and «+۷») | 295:2053 | 298:2234 |
| A9 | Row · every seat state | 295:2284 | 298:999 |
| B1 | Place details · 1 member, quiet «حتماً بریم» | 296:611 | 298:2381 |
| B2 | Place details · 1 member, after «حتماً بریم» | 296:685 | 298:2447 |
| B3 | Place details · 2 members, your seat empty | 296:761 | 298:2514 |
| B4 | Place details · 2 members, both said «بریم» | 296:838 | 298:2583 |
| B5 | Place details · 4 members, two others | 296:918 | 298:2655 |
| B6 | Place details · 10 members, two seats and «+N» | 296:998 | 298:2725 |
| B7 | Place details · every wording | 296:1079 | 298:1175 |
| B8 | Pick one · 4 members | 297:652 | 298:2796 |
| B9 | Place form, no «اولویت» | 297:689 | 298:2824 |
| B10 | Filter sheet, no «اولویت» group | 297:738 | 298:2854 |
| B11 | My lists, no «N اولویت بالا» | 297:940 | 298:3029 |
| Note | Round 7 rules: cue, tap cycle, messages, order, map pins | 298:710 | – |

Components: `Seat/row` 286:405 (24 px) and `Seat/person` 268:308 (40 px), each with `Level` = `want` | `strong`; `Seat/row-ghost`, `Seat/ghost`, `Seat/row-count`, `Seat/count`, `Seat/empty`. Code: `src/components/seat.tsx`.

## Decision records
Rendered comparisons that settled a choice, kept in `decisions/`: `fonts-test.png` (font criteria), `list-layouts.png` (layout 2: map strip above the rows), `welcome-on-picture.png` (Welcome option ن), `landing-29/` (#29: `options.png`, three landing layouts, ج first chosen; `welcome-steps.png`, the Welcome as it was, with the steps, and with steps and a second button, B chosen and built), `radix-screens.png` and `radix-forms.png` (Radix colour system). Other evidence: `audit.md` (audit of the first design, cited by the DESIGN.md never-list) and `reference/` (Telegram measurements, Mobbin patterns).
