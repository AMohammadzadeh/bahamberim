# Figma file and screen index

Rules live in [DESIGN.md](../DESIGN.md); this file says where each designed screen is in Figma and in the code.

## Figma
- File `pGqwXTsLhaGIUNlkD9zw9l`. Page "DESIGN.md · screens" (89:2) is the source: one frame per screen plus a "Components" frame (Button outline/quiet/danger/disabled, Chip on/off, Field).
- Variables: collection "DESIGN.md", modes Light (77:0) and Dark (126:0), Radix Colors 3.0 values. Key ids: bg 77:3, text 77:5, text-secondary 77:6, divider 77:7, fill 77:8, accent 77:10, on-accent 77:11, danger 77:12, ok 77:13, type tints 113:103–108, list colours 126:2–7, map water 126:8, accent-solid 126:9.
- Page "Logo" (143:2): older logo explorations, superseded by the decision in `docs/adr/0003-logo-bookmark-and-dot.md` (2026-11-06) (round 4 on real fonts, and a sheet of playful Persian fonts). Owner rules: no heart shapes; every changed detail needs a reason; the owner leans towards the name itself as the logo, playful and flowing (like Weverse or Bloom).
- Stale, not deleted (owner's call): Page 1 (the first, warm-palette designs) and the variable collections Color, Radius, Spacing and "Explore · Tea house".

## Illustration
- Welcome picture: made with the Weave tool «BahamBerim illustration style» (https://app.weavy.ai/tool/iECA80wetMXYUlxrWeaiY3; style text, reference images, Nano Banana 2.1, 2K, 4:5). Runs from Claude need a paid Weave plan, so they are run in the Weave web app.
- Source: `art/welcome-neighbourhood-v3.png` (1856 × 2304). The app serves `public/welcome.webp` (1080 wide, WebP). Reference photos and their licences: `art/ref/SOURCES.md`.

## Screens
| Screen | Figma node | Code |
|---|---|---|
| Welcome (first screen 92:2; below it, the steps, policy and support links 208:123 (support link 225:159), step component `Welcome/Step` 208:147 in Components) | 92:2, 208:123, 225:159 | `src/app/page.tsx` (signed out) |
| Sign in (email) | 92:38 | `src/app/signin/page.tsx`, `email-form.tsx` |
| Email code | 92:66 | `src/app/signin/code` |
| Sign in (password) | 92:93 | `src/app/signin/password` (flag `PASSWORD_LOGIN`) |
| Sign in (phone), later | 92:116 | not built |
| SMS code, later | 92:143 | not built |
| Onboarding name | 92:168 | `src/app/onboarding/name` |
| Join invite | 92:178 | `src/app/join/[token]` |
| My lists (round 7, no «N اولویت بالا»: B11 297:940, dark 298:3029; older 93:25 still shows priority) | 297:940 | `src/app/lists/page.tsx` |
| Empty lists | 93:79 | `src/app/lists/page.tsx` (no lists) |
| Create list | 93:105 | `src/app/lists/new` |
| Profile (Telegram support and channel rows 224:357, 224:366; #193) | 93:144 | `src/app/profile` (types row leads to `src/app/profile/types` when there are several lists; «اعلان‌ها» leads to `src/app/profile/notifications`) |
| Notifications | 185:104 (states: nothing set up 185:174, blocked on the phone 185:194, iPhone not installed 185:242, dark 185:293) | `src/app/profile/notifications` |
| Manage types | 93:198 | `src/app/l/[listId]/types` |
| Error (full page) | 93:246 | `src/app/error.tsx` |
| Unsubscribe | 93:253 | `src/app/unsubscribe` |
| List screen (map strip): round 7 «بریم» frames, see the section below; 77:14 is superseded (still shows priority) | 295:699 | `src/app/l/[listId]/page.tsx`, `src/components/place-card.tsx`, `src/components/list-tabs.tsx`, `src/components/wants.tsx`, `src/components/seat.tsx` |
| List screen (map enlarged): not redrawn in round 7; the accent-pin rule is on each round 7 list frame's map strip and in note 298:710 | 78:2 | `src/app/l/[listId]/map-tab.tsx` (`?tab=map`) |
| State: loading | 85:2 | `src/app/loading.tsx` |
| State: no results | 85:128 | list page |
| State: empty list | 85:254 | list page |
| State: place without location | 85:380 | list page |
| State: map failed | 85:506 | not built |
| Filters sheet (round 7, no «اولویت» group: B10 297:738, dark 298:2854 for contents only; the scrim stays as in `sheet.tsx`) | 297:738 | `src/app/l/[listId]/filter-sheet.tsx` |
| Pick for us (round 7, people line instead of the priority marker: B8 297:652, dark 298:2796) | 297:652 | `src/app/l/[listId]/pick` |
| Visited history | 94:238 | `src/app/l/[listId]/visited` |
| Delete confirm | 94:344 | `src/app/p/[placeId]/place-actions.tsx` |
| Add place (search) | 95:59 | `src/app/l/[listId]/add` (`add-hub.tsx`) |
| No results (search) | 95:112 | `src/app/l/[listId]/add` |
| Paste link | 95:156 | `src/app/l/[listId]/add/link` |
| Pin drop | 95:191 | `src/app/l/[listId]/add/pin`, `src/components/pin-screen.tsx` |
| Place form (round 7, no «اولویت»: B9 297:689, dark 298:2824) | 297:689 | `src/components/place-form.tsx` (also edit: `src/app/p/[placeId]/edit`) |
| Place details (round 7 «بریم»: B1 to B7 below; 96:81 is superseded, still shows priority) | 296:761 | `src/app/p/[placeId]/page.tsx`, `src/components/wants.tsx` |
| Mark visited sheet | 96:147 | `src/components/visit-sheet.tsx` |
| Place visited | 96:244 | `src/app/p/[placeId]/page.tsx` (visited) |
| List settings | 97:92 | `src/app/l/[listId]/settings` |
| Permission picker | 97:171 | `src/app/l/[listId]/settings` |
| Invite | 97:207 | `src/app/l/[listId]/invite` |

## «بریم» · round 7 (#232, #240)
The current set, in section "Leaks · 2026-11-08" (241:148) under the title «بریم» · round 7 · the current set. Every frame is 390 wide with a Dark copy. Round 5 and round 6 Want frames sit under "Superseded …" (294:498): do not build from them. Frame row order is not the spec; `orderByWants` in `src/lib/core/wants.ts` is (#240 product decision).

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
