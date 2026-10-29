# North-star reference: Telegram, chat list (iOS)

Source: Telegram's own screenshot page https://telegram.org/tour/screenshots (the page says the screenshots are public domain, CC0 1.0).
Files: `tg-chat-list.png` (main chat list), `tg-shared-media.png`, `tg-group-poll.png`. All 1125×2436 = 375×812 pt at 3×.
Values below are **measured from the pixels** of `tg-chat-list.png` unless marked "estimate". The screenshot is English and left-to-right; in Persian the whole row mirrors (avatar on the right, time on the left).
Telegram Web K SCSS (`tweb-*.scss`) is saved too but is desktop CSS with many special cases; not used for values.

## Structure of one row (the part we copy)

| Part | Value | How known |
|---|---|---|
| Row height | **76 pt, fixed** (dividers every 228 px at 3×) | measured |
| Row container | no card, no radius, no shadow; white page, row is just a strip | seen |
| Leading avatar | **60 pt circle**, 10 pt from the screen edge, 8 pt above and below | measured |
| Gap avatar → text | 10 pt, so text starts at **80 pt** | measured |
| Divider | **hairline ≈ 0.67 pt, `#E4E4E6`**, starts at the text edge (80 pt) and runs to the screen edge, not under the avatar | measured |
| Trailing inset | ≈ 9–10 pt | measured |
| Line 1 left | name, **≈ 17 pt, semibold, `#000000`**, one line | cap height 11.7 pt → 17 pt (estimate) |
| Line 1 right | time, **≈ 14–15 pt, regular, `#8E8E93`** | colour measured, size estimate |
| Line 2 | message preview, **≈ 15 pt, regular, `#8E8E93`**, up to 2 lines, clipped | colour measured, size estimate |
| Bottom right | one small status: unread **badge = 20 pt circle, `#007AFF`, white number**, or a pin icon | measured |
| Pinned row | slightly tinted background `#FBFBFC` and full-width dividers | measured |

Rhythm: only a few values appear: 8 / 10 / 20 / 60 / 76 pt. Everything is on a 2–4 pt grid; there is no "gap between cards" because there are no cards.

## Colour use

- Text: black for the thing you read first, one grey `#8E8E93` for everything else (preview, time, tab labels).
- Page and bars: white rows, bars `#FBFBFC`, search field `#EAEAEC`.
- **One accent, `#007AFF`**: used only for "something needs you" (unread badge, selected tab, links like "Edit"). Not used for decoration.
- Green is used for a **meaning** (secret chat), not as a second accent.

## Chrome

- Top bar: large-ish title centred, plain text buttons ("Edit", an icon) at the sides, then a search field (36 pt tall, ≈ 10 pt radius, grey fill, no border).
- Bottom: a **full-width tab bar** with 4 icon + label tabs; active = accent colour, others grey; translucent bar `#FBFBFC` with a hairline on top. No pill, no shadow, no floating.
- Only circles are round (avatars, badges). Nothing else is rounded except the search field.

## Density

About 8 rows visible on an 812 pt phone (76 pt each). The user scans a long list quickly; one tap opens a row.

## What Telegram does NOT tell us (decide by JOB, not REFERENCE)

- No map, no list/map switch.
- No priority ordering or priority display (we need one visible marker for "high").
- No type filter chips.
- No big primary action button ("pick one for us") and no add-button pattern other than the compose icon at the top right.
- Distance numbers (Telegram's right column is a time; ours is a distance the user compares).
