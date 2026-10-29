# Screen index: Figma ↔ code

Figma file `pGqwXTsLhaGIUNlkD9zw9l`, page "DESIGN.md · screens" (id 89:2). Components on the same page, top row ("Components"). Variables: collection "DESIGN.md".
Contact sheets: `design-work/mockups/screens/` (overview: `ALL-screens-overview.png`). Page 1 still holds the OLD designs (superseded; do not use for new work).

| Screen | Figma node | Code route / file |
|---|---|---|
| Welcome | 92:2 | `src/app/page.tsx` (signed out) |
| Sign in (email) | 92:38 | `src/app/signin` |
| Email code | 92:66 | `src/app/signin/code` |
| Sign in (password) | 92:93 | `src/app/signin/password` (flag) |
| Sign in (phone), later | 92:116 | not built |
| SMS code, later | 92:143 | not built |
| Onboarding name | 92:168 | `src/app/onboarding/name` |
| Join invite | 92:178 | `src/app/join/[token]` |
| My lists | 93:25 | `src/app/lists` |
| Empty lists | 93:79 | `src/app/lists` (no lists) |
| Create list | 93:105 | `src/app/lists/new` |
| Profile | 93:144 | `src/app/profile` |
| Manage types | 93:198 | `src/app/l/[listId]/types` |
| Error (full page) | 93:246 | `src/app/error.tsx` |
| Unsubscribe | 93:253 | `src/app/unsubscribe` |
| List screen (map strip) | 77:14 | `src/app/l/[listId]/page.tsx`, `place-card.tsx`, `list-tabs.tsx` |
| List screen (map enlarged) | 78:2 | `src/app/l/[listId]/map-tab.tsx` (becomes the enlarged view) |
| State: loading | 85:2 | `src/app/loading.tsx` |
| State: no results | 85:128 | list page |
| State: empty list | 85:254 | list page |
| State: place without location | 85:380 | list page |
| State: map failed | 85:506 | list page |
| Filters sheet | 94:40 | `src/app/l/[listId]/filter-sheet.tsx` |
| Pick for us | 94:210 | `src/app/l/[listId]/pick` |
| Visited history | 94:238 | `src/app/l/[listId]/visited` |
| Delete confirm | 94:344 | `src/app/p/[placeId]/place-actions.tsx` |
| Add place (search) | 95:59 | `src/app/l/[listId]/add` |
| No results (search) | 95:112 | `src/app/l/[listId]/add` |
| Paste link | 95:156 | `src/app/l/[listId]/add` |
| Pin drop | 95:191 | `src/components/pin-screen.tsx` |
| Place form | 95:217 | `src/components/place-form.tsx` (also used to edit) |
| Place details | 96:81 | `src/app/p/[placeId]/page.tsx` |
| Mark visited sheet | 96:147 | `src/components/visit-sheet.tsx` |
| Place visited | 96:244 | `src/app/p/[placeId]/page.tsx` (visited) |
| List settings | 97:92 | `src/app/l/[listId]/settings` |
| Permission picker | 97:171 | `src/app/l/[listId]/settings` |
| Invite | 97:207 | `src/app/l/[listId]/invite` |

Components (Button/outline, quiet, danger, disabled; Chip/on, off; Field): see the "Components" frame.
Stale in Figma: old variable collections (Color, Radius, Spacing, Explore · Tea house) and all of Page 1.
Route names are best guesses from the folder layout; check each one when building the screen.
