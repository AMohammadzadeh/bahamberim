# Priority: list screen

Realistic data used (list "با سارا", 12 places not yet visited, 14 visited):

| Place | Type | Distance | Priority |
|---|---|---|---|
| چیز فکتوری | کافه رستوران | ۲٫۱ کیلومتر | بالا |
| طهران باربیکیو | فست‌فود | ۴۰ کیلومتر | معمولی |
| فودینو | رستوران | ۶۰ کیلومتر | معمولی |
| کافه لمیز (Instagram reel attached, note "پاستاش تو ریل عالی بود") | کافه | ۳٫۴ کیلومتر | بالا |
| باغ کتاب | دیدنی | ۸ کیلومتر | کم |

## Ranking

**Primary (one thing): the place name, scanned down a list.** The user came to see which places are there and tap one.

**Secondary (needed every time they decide):**
- Distance, as the number on the row's right edge (story 25: choose by distance). Telegram's matching slot is the time, top right.
- Type, as grey text on the second line (story 21).
- "High priority" marker, only when high (story 22). Telegram's matching slot is the unread badge, bottom right. It is the **one** accent on the row.
- Type filter chips (story 21).
- "Pick one for us" button (story 26). Must stay reachable however long the list is.
- Add place button (task 2).
- List / map switch (story 24).

**Tertiary (needed sometimes, moves out of the row or the first view):**
- "۱۲ جای رفته" visited count/link, to the history screen (story 32).
- Member avatars and list settings (open from the title or a menu).
- Advanced filters (priority, status, has-location), already in the filter sheet.
- Address / city, note text, source link, who added it: place detail screen only.
- Back button: stays (navigation), but plain, no coloured chip.

**Remove:**
- The "معمولی" (normal) priority label. Only high carries information; low can be a quiet grey word or nothing.
- The alternating butter/peach thumbnail background.
- White shadowed card around each place.
- Decorative coral on glyphs, avatars and tab fill (accent is kept for "needs attention / primary action").

## Compared with Telegram

| Telegram row slot | Their content | Our content |
|---|---|---|
| leading avatar | person photo | small type glyph in one neutral colour (keeps "cafe vs restaurant" scannable) |
| line 1 left | name, bold black | place name, bold |
| line 1 right | time, grey | distance, grey, tabular digits |
| line 2 | message preview, grey | type · city, grey |
| bottom right | unread badge (the one accent) | "اولویت بالا" marker (the one accent), visited mark only inside the visited filter |

## Decision (Checkpoint 3)
Owner chose option A (2026-10-29): only high priority is marked; one neutral glyph colour for all types; no alternating tiles.
