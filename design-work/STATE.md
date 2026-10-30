# Design work state

Workflow: product-design-constraints (started 2026-10-28). Branch `design/warm-tokens`. Last update 2026-10-30.

## Where things are
- **Rules:** `DESIGN.md` (repo root). Copy rules: `docs/ux-writing.md`.
- **Figma:** file `pGqwXTsLhaGIUNlkD9zw9l`, page "DESIGN.md · screens" (89:2), 41 frames plus components; index in `screens.md`; overview image `mockups/all-screens.png`. Page 1 and the older variable collections are stale (old designs); not deleted.
- **Variables:** collection "DESIGN.md", modes Light (77:0) and Dark (126:0), Radix 3.0 values. Key ids: bg 77:3, text 77:5, text-secondary 77:6, divider 77:7, fill 77:8, accent 77:10, on-accent 77:11, danger 77:12, ok 77:13, type tints 113:103–108, list colours 126:2–7, map water 126:8, accent-solid 126:9.
- **Evidence and references:** `audit.md` (original audit), `priority.md`, `reference/` (Telegram measurements, Mobbin), `copy-pass.md` (every copy change and the facts behind it).
- **Mockups that record decisions:** `mockups/fonts-test.png` (font criteria), `mockups/list-layouts.png` (layout 2), `mockups/welcome-on-picture.png` (Welcome option ن), `mockups/radix-screens.png` and `mockups/radix-forms.png` (colour system). Radix scales cached in `mockups/radix/`.
- **Images:** Weave tool «BahamBerim illustration style» https://app.weavy.ai/tool/iECA80wetMXYUlxrWeaiY3 (style text, reference images, Nano Banana 2.1, 2K, 4:5). Edit flow https://app.weavy.ai/flow/6gtV4oGkOZ6uZ1RO7l6imQ. Weave runs from Claude need a paid plan; run them in the Weave web app. Credits left: about 110 of 150. Welcome picture: `mockups/art/weave/neighbourhood-v3.png` (app copy `neighbourhood-v3-1080.webp`, Figma copy `.jpg`). Photo sources: `mockups/art/ref/SOURCES.md`.

## Decisions (owner)
- Key screen: single list `/l/[listId]`; north star Telegram chat list; layout 2 (map strip on top, tap to enlarge).
- Spacing kept (row 76, 10/16); type sizes kept (28/17/15/14/13/11); font Vazirmatn for now (Fontiran shortlist Ravi, Lahzeh, Yekan Bakh, Dana untested; one font only).
- Colour: **Radix Colors** (2026-10-30), mauve greys, tomato accent, place types orange/amber/teal, lists plum/iris/grass, danger crimson, ok green; selected chip = tomato-11 fill with page-colour text; dark mode from Radix dark scales.
- Welcome: full-screen illustration (Tehran neighbourhood, two friends without headscarves, café and park pins), mauve-12 fade, white text, no logo or app name.

## Next
- Code on this branch: tokens in `src/app/globals.css` from DESIGN.md (both modes), CLAUDE.md pointer to DESIGN.md, shared components, screens one by one, copy from `copy-pass.md`, remove the list `audience` question from `src/app/lists/new/list-form.tsx` (column can stay unused or be dropped), Neshan map strip, tabular digits check.
- Figma: add the "جاهای حذف‌شده" section to List settings; decide whether to delete the stale Page 1.
- Ask before committing. Do not commit Codex's files (`docs/liara-deployment.md`, `tmp/`, `output/`, `debug.log`).
