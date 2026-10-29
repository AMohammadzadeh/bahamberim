# Audit: list screen (key screen)

Audited: the screen as coded today (`src/app/l/[listId]/page.tsx`, matches Figma "Home A" 2:3). Screenshots: `design-work/current/`.
The newer Figma "Tea house · Home" (51:2) is not in code; it is noted at the bottom.

Tags: JOB = the product's task needs it · REFERENCE = copied from a north-star product (none chosen yet, so none) · ARBITRARY = either works, picked once · DEFAULT = no traceable reason.

| # | Element | Current value | Tag | Reason |
|---|---|---|---|---|
| 1 | Font family | Vazirmatn | ARBITRARY | Persian needs a Persian-capable font (JOB), but the specific family was picked by comparing 5 on the real screen; any good Persian font works |
| 2 | Digits | Persian digits via `fa()` | JOB | Persian users read Persian digits |
| 3 | Digit alignment | Proportional figures, not tabular | DEFAULT | Distances ("۲٫۱ کیلومتر", "۴۰ کیلومتر") are compared down the list, tabular figures would line them up |
| 4 | Page title | 24px bold | DEFAULT | none |
| 5 | Card title | 18px bold | DEFAULT | none |
| 6 | Meta line (type · distance) | 13px, muted brown `#8a7366` | DEFAULT | none. Contrast 4.1:1, below AA 4.5:1 |
| 7 | Chip text | 14px medium | DEFAULT | none |
| 8 | Button text | 17px medium | DEFAULT | none |
| 9 | Tag text | 12px medium | DEFAULT | none |
| 10 | Page background | cream `#fff4e8` | DEFAULT | came from the mood word "Warm & social" in the first Figma direction |
| 11 | Text color | dark brown `#2b1b14` | DEFAULT | none |
| 12 | Accent color | coral `#e8553d` | ARBITRARY | matches the approved app icon. White text on it is 3.6:1, fails AA |
| 13 | Accent: selected filter chip | coral fill | DEFAULT | none |
| 14 | Accent: high-priority tag | coral fill | JOB | priority sorts the list (story 22), so it needs to stand out |
| 15 | Accent: thumbnail glyph | coral icon | DEFAULT | the same coral also means "selected" and "primary action", so it carries no single meaning |
| 16 | Accent: "pick one" button and round add button | coral fill | JOB | these are the two primary actions (tasks 1 and 2) |
| 17 | Thumbnail background | alternates butter / peach by row index | DEFAULT | colour says nothing about the place; it only breaks up the column |
| 18 | Thumbnail size and shape | 64px, radius 20 | DEFAULT | none |
| 19 | Place representation | every place is a white shadowed card with a thumbnail | DEFAULT | none. The job is scanning a list to pick one |
| 20 | Corner radius | card 24, thumbnail 20, chips and buttons fully round | DEFAULT | none |
| 21 | Elevation | soft shadow `0 4px 16px` on cards, no borders | DEFAULT | none |
| 22 | Spacing rhythm | `px-5`, card gap 12, section gap 16, card padding 14 | DEFAULT | none, no stated scale |
| 23 | Icon style | 24px grid, 1.9 stroke line icons | DEFAULT | none |
| 24 | Priority display | a pill on every card, including "معمولی" (normal) | DEFAULT | 2 of 3 cards say "normal", which is noise. Only "high" is information |
| 25 | Distance display | inside the muted meta text, same weight as the type | DEFAULT | the spec says people choose by distance (story 25), but it is the least visible text |
| 26 | Sort order | high priority first, no visible grouping | JOB | story 22 |
| 27 | Visited marker | green "رفتیم" tag, only in the "all" status filter | JOB | story 31, separates visited from not visited |
| 28 | Filter by type | filter button + horizontal chips | JOB | story 21 ("a cafe tonight") |
| 29 | Header | back chip, list name, "۱۲ جای رفته" link, overlapping member avatars | DEFAULT | the avatars alternate coral/dark with no meaning, and the avatar stack opens settings (not obvious) |
| 30 | List / map switch | bottom pill, selected = dark fill | JOB | story 24 (the shape of the pill is DEFAULT) |
| 31 | Add place | round coral button next to the switch | JOB | task 2, must be a few taps |
| 32 | "Pick one for us" | full-width coral button placed after the last card | DEFAULT | position: it scrolls away when the list has 15+ places, although it is a main action (story 26) |
| 33 | Density | 3 cards in the first 844px, ~110px per card | DEFAULT | none. A list of 20 places needs about 6 screens of scrolling |
| 34 | Above the fold | title, 4 chips, 3 cards, pick button | DEFAULT | no map preview, no count of places left |
| 35 | Empty state | big butter tile with "؟" or a dice, title, text, one button | DEFAULT | none |
| 36 | Loading state | pulsing skeleton of `chip` colour, radius 24 | DEFAULT | none |
| 37 | Press feedback | `active:scale-[0.99]`, 0.18–0.22s fades | DEFAULT | none |
| 38 | Page backdrop outside the phone column | `#f3e7d8` | DEFAULT | none |

## Count

38 decisions: **DEFAULT 28** · JOB 8 · ARBITRARY 2 · REFERENCE 0 (no north-star yet).
(Rows 2, 14, 16, 26, 27, 28, 30, 31 are JOB; rows 1 and 12 are ARBITRARY.)

## Not in the table: the "Tea house · Home" direction (Figma 51:2)

Dark tea-brown header, parchment page, saffron highlight, art tiles per place type, floating dark tab bar.
It is not in code and was never confirmed by the owner. Its decisions are DEFAULT until traced to a job or a reference (the dark header block, art tiles and floating bar especially).
