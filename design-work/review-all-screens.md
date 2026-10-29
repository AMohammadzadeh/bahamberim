# Design review: all screens except the list screen

Reviewed 2026-10-29: Figma page "DESIGN.md · screens" (30 screens) against `DESIGN.md`, `design-work/reference/telegram.md` and the review checklist. The list screen has its own file (`review-list-screen.md`).
After image: `design-work/mockups/screens/review-fixes.png`. Overview: `design-work/mockups/screens/ALL-screens-overview.png`.

## Side-by-side with Telegram (all screens)

Kept as the reference has it: flat rows with a hairline from the text edge, one grey for secondary text, no cards or shadows, full-width bars, grouped settings rows (Profile, List settings, Manage types, Add place) modelled on Telegram's settings list, 17 / 15 / 13 text.
Differences kept because a JOB entry justifies them: the coral accent for priority and the main actions, outlined buttons, 28 px headings on top-level and form screens (ARBITRARY, tagged), sheets and dialogs for the filter, rating and delete steps.

## Findings

| # | Finding | Rule or source cited | Severity | Fix | Status |
|---|---|---|---|---|---|
| 1 | Manage types showed a coral "ویرایش" link on every row (4 coral links stacked), louder than the type names | Accent usage (coral = "look here"); Subtract: labels shouting louder than values | medium | replaced by a quiet chevron on each row; the row itself opens the edit | fixed |
| 2 | Visited history and "previous visits" used black stars, which pulled the eye away from the place names | Priority check: tertiary items must be quiet | medium | stars are secondary grey `#6C6C70` in list rows; black stays only where the rating is the primary content (place page, rating input) | fixed |
| 3 | Create list: section labels sat 16 px further in than the fields and chips | Subtract: misaligned edges | medium | label padding removed | fixed |
| 4 | Missing error states: wrong code, expired invite, search without connection, location not allowed | Subtract: missing empty/loading/error states; danger rules 1, 2 | medium | designed with the exact wording from the code ("کد درست نیست", "این لینک منقضی شده…", "اتصال برقرار نشد…", "اجازه‌ی دسترسی به موقعیت داده نشد."); danger always with icon + words, never on the list screen | fixed (row 8 in Figma) |
| 5 | Text sizes: 11 / 13 / 14 / 15 / 17 / 24 / 28 (7), two weights | Subtract: about 4 sizes | low | accepted: 17 / 15 / 14 are Telegram's own, 13 and 11 are captions and tab labels, 24 is the initial in glyph circles (tagged in DESIGN.md), 28 is the heading | accepted |
| 6 | List settings has two rows both named "دعوت عضو جدید" (the action and the permission rule) | Subtract: inconsistent labels | low | not changed: it is the owner's copy from the old Figma; suggest renaming the permission row (for example «دعوت کردن») | open (copy) |
| 7 | Share targets on Invite are letters in circles (ت ا پ), not app logos | Never-list: emoji as icons; no brand marks | low | kept: letters + names; real icons would need the apps' logos | accepted |
| 8 | Numbers cannot be set to tabular figures in Figma | Token font.numeric | low | verify in code with `font-variant-numeric: tabular-nums` | open (code) |
| 9 | Place page action row uses an icon next to every word (navigate, edit, delete) | Subtract: icons that add nothing next to text | low | kept for a consistent row; the delete icon is required by the danger rules | accepted |
| 10 | Not designed yet: loading and "sending…" button states on forms; offline banner | Subtract: missing loading states | low | design when building the form components in code | open |

## Not found

No shadows, cards, nested boxes, gradients, emoji icons, floating or pill bars; no text under 4.5:1 (disabled controls are exempt); coral only in the allowed places; every colour tied to a `DESIGN.md` variable (one white toggle knob excepted).
