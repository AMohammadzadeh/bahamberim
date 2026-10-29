# Design work state

Workflow: product-design-constraints (started 2026-10-28)

## Phase
7 — All phone screens designed in Figma (page "DESIGN.md · screens"); waiting for owner review, then code

## Facts found
- No DESIGN.md exists in the repo or in git history (the owner believed there was one).
- Figma file key `pGqwXTsLhaGIUNlkD9zw9l`. Current coded design = "Home A" (2:3). Newer, not-in-code direction = "Tea house · Home" (51:2), see memory notes.
- Code tokens: `src/app/globals.css`. Key screen code: `src/app/l/[listId]/page.tsx`, `src/components/place-card.tsx`, `src/components/list-tabs.tsx`, `src/components/ui.tsx`.
- Screenshots saved in `design-work/current/`.

## Decisions made
- Checkpoint 1 (confirmed): job = shared places wishlist for friends/couples, Persian, phone. Top tasks: 1 decide where to go (filter, priority, pick one), 2 add a place fast, 3 mark visited / look back. Key screen = single-list screen (`/l/[listId]`).
- Audit done: `design-work/audit.md`, 28 of 38 decisions DEFAULT.

- Checkpoint 2 (owner's own pick, after rejecting Google Maps / Things 3 / Divar and then Airbnb Wishlists / Apple Reminders / Linear): **Telegram**, the chat list. Matches: scan-a-list-and-pick, Persian RTL, familiar to the users. Does NOT match: no map, no priority, no type filter, no list/map switch. Those parts will be decided by JOB, not REFERENCE.
- Reference collected from Telegram's official CC0 screenshots, measured from pixels: `design-work/reference/telegram.md` (row 76pt, avatar 60pt, hairline dividers from 80pt, one grey `#8E8E93`, one accent `#007AFF`, no cards/shadows, full-width tab bar).
- Priority draft: `design-work/priority.md`.

- Checkpoint 3: owner chose A (only high priority marked, neutral type glyph).
- Checkpoint 4 (accent): owner chose coral `#C8402A` after asking how to handle the clash with danger red; four rules agreed (danger never on list screen; danger always icon + words; danger = crimson `#A3123A`; priority = dot + words).
- Telegram grey `#8E8E93` fails AA (3.3:1); DESIGN.md uses `#6C6C70` (JOB deviation).
- `DESIGN.md` written at project root (draft).

- DESIGN.md approved by owner (2026-10-29).
- Owner rule: show design options as rendered images, not text (memory: feedback-show-designs-visually).
- Phase 6 mockup: `design-work/mockups/list-layouts.png` (source `build_layouts.py` -> `list-layouts.html`): 1 list + map tab, 2 map strip on top (no map tab), 3 two sections (high priority / rest).

- Checkpoint 5: owner chose layout 2 (map strip on top, tap map to enlarge). Built in Figma file pGqwXTsLhaGIUNlkD9zw9l, page 1 at y=9000: frames 77:14 (default) and 78:2 (map enlarged). New variable collection `DESIGN.md` (colours) is bound to the fills.
- Design review done: `design-work/review-list-screen.md`. Owner chose the outlined coral pick-one button (C). DESIGN.md updated (weights, button, map pins, row marker on line 2).

- Owner asked (2026-10-29) to finish ALL pages in Figma before code. Done: page "DESIGN.md · screens" with 37 frames, components (Button/outline, quiet, danger, disabled; Chip/on, off; Field), index `design-work/screens.md`, priorities of every screen in DESIGN.md. Audit: 2 weights, sizes 11/13/14/15/17/24/28, all colours bound to variables. List states: frames 85:2, 85:128, 85:254, 85:380, 85:506.
- Contact sheets: `design-work/mockups/screens/`, overview `ALL-screens-overview.png`.
- Design review of all other screens done (`review-all-screens.md`): fixed Manage types links, grey stars in list rows, Create list alignment; added 4 error states (Figma row 8: 105:107 wrong code, 105:143 invite expired, 105:149 search failed, 105:206 location denied). Owner approved two new never-list rules (repeated coral links; coloured secondary icons/stars). Open copy question: two rows named "دعوت عضو جدید" in List settings.

- Owner feedback 2026-10-29: design felt underdeveloped (one colour) and wants more care on fonts, sizes, spacing. Decisions so far: spacing = keep current rhythm (row 76, 10/16); background stays white; wants colour beyond coral. Mobbin MCP connected (references in `reference/mobbin.md`). Fonts: owner wants criteria-based reasoning; test sheet `mockups/fonts-test.png`; Estedad fails (decimal mark, Latin spacing); Vazirmatn/Sahel/Shabnam pass, Vazirmatn recommended. White colour options in `mockups/explore-white.png`; owner has not chosen yet. Sizes: bigger Persian scale recommended, pending.

- Colour decided: ب + پ (warm brown text on white, tint per place type, tint per list). Recorded in DESIGN.md tokens.
- Font (2026-10-30): owner rejected two fonts (Peyda titles + Vazirmatn text): one font per app. Fontiran shortlist with stated equal-width digits: Ravi, Lahzeh, Yekan Bakh, Dana (untested; tester needs login). **Owner: keep Vazirmatn for now, decide the font later.** Font switch must stay a one-token change in code.

## Open questions / next
- Type scale decided (2026-10-30): **keep current sizes** (28 / 17 / 15 / 14 / 13 / 11, line height 1.5); bigger scale rejected (`mockups/type-scale.png`).
- Figma updated to ب+پ (2026-10-30): variables in collection `DESIGN.md` changed (bar white, text #2B1B14, secondary #74625A, divider #ECE4DA, fill/glyph #F4EEE6); new variables color/tint/restaurant|cafe|sights (+ -icon), VariableID:113:103–108; place glyphs tinted by their icon type (چیز فکتوری and کافه لمیز = cafe, باغ کتاب = sights, others restaurant), list glyphs on My lists tinted (س restaurant, ع sights, خ cafe); 202 hardcoded black/grey/divider paints bound to variables; map land/water warmed; sheet scrims at 40%. Overview: `mockups/screens/ALL-screens-warm.png`.
- Next: owner review of the warm screens, then code on a separate branch.
- Font revisit later: test the shortlist against the criteria (decimal mark, tnum, word space, small text, Latin, weights, tone).
- Owner has not reviewed the whole set yet. Apply changes first, then code.
- Not designed: dark mode (needs palette decision), tablet/laptop, landing page, edit place (reuses the place form).
- Code on a separate branch (nothing in `src/` changed yet): tokens in `globals.css`, pointer to DESIGN.md in CLAUDE.md, shared components (row, bar, buttons, field, sheet), screens one by one; verify tabular figures; map strip with tap-to-enlarge on Neshan. Do not commit Codex's files (docs/liara-deployment.md, tmp/, output/).
- Old Figma Page 1 and old variable collections are stale; the owner decides whether to delete them.
