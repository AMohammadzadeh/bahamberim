# Design review: list screen (map-strip layout)

Reviewed: Figma frames "List · map strip (DESIGN.md)" 77:14 and "List · map enlarged (DESIGN.md)" 78:2, file `pGqwXTsLhaGIUNlkD9zw9l`, against `DESIGN.md` and `design-work/reference/telegram.md`.
Images: `design-work/mockups/review-after.png` (A default, B quiet-button variant, enlarged map). Realistic Persian data, 5 places.

## 1. Side-by-side with Telegram

Kept as the reference has it: 76 px rows, 60 px circle glyph, hairline divider from the text edge to the screen edge, one grey for secondary text, no cards or shadows, full-width tab bar.

| Difference | Justified by | Result |
|---|---|---|
| Map strip, chips, pick button | JOB (no equivalent in Telegram) | kept |
| Priority marker sits on line 2 at the far side, not on a third line | JOB (keeps rows at 76 px) | kept, DESIGN.md row anatomy updated |
| 28 px page title; Telegram has a small bar title | ARBITRARY (tagged in DESIGN.md) | kept |
| Secondary text `#6C6C70`, not `#8E8E93` | JOB (AA contrast) | kept |
| Row text inset 10 px while header and map use 16 | REFERENCE (Telegram's row inset is 10) | kept |

## 2–4. Findings

| # | Finding | Rule or source | Severity | Fix | Status |
|---|---|---|---|---|---|
| 1 | Three font weights on one screen (Regular, SemiBold, Bold for the title) | Subtract pass: max 2 weights | medium | title is now SemiBold | fixed |
| 2 | Button text 16 px, not a token size | Rule check: sizes not on the scale | low | now 17 (row-title size) | fixed |
| 3 | Chip side padding 14 px, not on the space scale (4·8·10·16·20) | Rule check: space.scale | low | now 16 | fixed |
| 4 | Map pins told priority apart by colour alone (coral vs grey) | Never-list: meaning carried by colour alone | medium | high-priority pins are larger and have a white centre dot; others are small grey. Tapping a pin shows its row with the words "اولویت بالا" | fixed |
| 5 | Coral on map pins was not in "Accent usage" | Rule check: accent outside allowed places | low | the pin means the same as the row marker (high priority), so DESIGN.md "Accent usage" now lists it. **Revert if you disagree** | fixed in DESIGN.md |
| 6 | Enlarged state showed two hairlines in a row (row divider + pick bar top line) | Subtract pass: stacked borders | low | row divider removed in that state | fixed |
| 7 | 6 text sizes on one screen (28, 17, 15, 14, 13, 11) | Subtract pass: about 4 | low | accepted: 17/15/14 are Telegram's own row sizes, 13 is the marker/subtitle, 11 is the tab label. Not reduced further | accepted |
| 8 | The filled coral "pick one" button is the heaviest thing on the screen, heavier than the place names (primary) | Priority check: nothing should compete with the primary | medium | needs a product decision, see owner question | fixed: owner chose C, an outlined coral button (see `design-work/mockups/pick-button-options.png`); DESIGN.md updated |
| 9 | Missing states: empty list, no results for a filter, loading, places without a location, map failed to load | Subtract pass: missing empty, loading or error states | medium | designed 2026-10-29: loading, no results, empty list, place without location, map failed (`design-work/mockups/list-states.png`); DESIGN.md has a "List screen states" section | fixed |
| 10 | Tabular figures cannot be set in Figma through the API | Token font.numeric | low | verify in code with `font-variant-numeric: tabular-nums` | open (code) |
| 11 | Map art is a placeholder, not the Neshan map | n/a | info | real map tiles and pins come from code | info |

## Not found

No shadows, cards, nested boxes, gradients, emoji icons, floating or pill tab bar, text under 4.5:1, or accent on glyphs and headers.
