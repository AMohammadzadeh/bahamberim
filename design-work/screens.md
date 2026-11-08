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
| My lists | 93:25 | `src/app/lists/page.tsx` |
| Empty lists | 93:79 | `src/app/lists/page.tsx` (no lists) |
| Create list | 93:105 | `src/app/lists/new` |
| Profile (Telegram support and channel rows 224:357, 224:366; #193) | 93:144 | `src/app/profile` (types row leads to `src/app/profile/types` when there are several lists; «اعلان‌ها» leads to `src/app/profile/notifications`) |
| Notifications | 185:104 (states: nothing set up 185:174, blocked on the phone 185:194, iPhone not installed 185:242, dark 185:293) | `src/app/profile/notifications` |
| Manage types | 93:198 | `src/app/l/[listId]/types` |
| Error (full page) | 93:246 | `src/app/error.tsx` |
| Unsubscribe | 93:253 | `src/app/unsubscribe` |
| List screen (map strip) | 77:14 | `src/app/l/[listId]/page.tsx`, `src/components/place-card.tsx`, `src/components/list-tabs.tsx` |
| List screen (map enlarged) | 78:2 | `src/app/l/[listId]/map-tab.tsx` (`?tab=map`) |
| State: loading | 85:2 | `src/app/loading.tsx` |
| State: no results | 85:128 | list page |
| State: empty list | 85:254 | list page |
| State: place without location | 85:380 | list page |
| State: map failed | 85:506 | not built |
| Filters sheet | 94:40 | `src/app/l/[listId]/filter-sheet.tsx` |
| Pick for us | 94:210 | `src/app/l/[listId]/pick` |
| Visited history | 94:238 | `src/app/l/[listId]/visited` |
| Delete confirm | 94:344 | `src/app/p/[placeId]/place-actions.tsx` |
| Add place (search) | 95:59 | `src/app/l/[listId]/add` (`add-hub.tsx`) |
| No results (search) | 95:112 | `src/app/l/[listId]/add` |
| Paste link | 95:156 | `src/app/l/[listId]/add/link` |
| Pin drop | 95:191 | `src/app/l/[listId]/add/pin`, `src/components/pin-screen.tsx` |
| Place form | 95:217 | `src/components/place-form.tsx` (also edit: `src/app/p/[placeId]/edit`) |
| Place details | 96:81 | `src/app/p/[placeId]/page.tsx` |
| Mark visited sheet | 96:147 | `src/components/visit-sheet.tsx` |
| Place visited | 96:244 | `src/app/p/[placeId]/page.tsx` (visited) |
| List settings | 97:92 | `src/app/l/[listId]/settings` |
| Permission picker | 97:171 | `src/app/l/[listId]/settings` |
| Invite | 97:207 | `src/app/l/[listId]/invite` |

## Decision records
Rendered comparisons that settled a choice, kept in `decisions/`: `fonts-test.png` (font criteria), `list-layouts.png` (layout 2: map strip above the rows), `welcome-on-picture.png` (Welcome option ن), `landing-29/` (#29: `options.png`, three landing layouts, ج first chosen; `welcome-steps.png`, the Welcome as it was, with the steps, and with steps and a second button, B chosen and built), `radix-screens.png` and `radix-forms.png` (Radix colour system). Other evidence: `audit.md` (audit of the first design, cited by the DESIGN.md never-list) and `reference/` (Telegram measurements, Mobbin patterns).
