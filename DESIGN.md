# DESIGN.md

Status: draft for owner approval, written 2026-10-29. Covers the list screen first (`/l/[listId]`); other screens follow after it passes design review.
This file replaces the earlier Figma directions ("Home A", "Warm & social", "Tea house") for the list screen. Their tokens in `src/app/globals.css` and in the Figma variables are stale until this file is applied.

## Product job
A shared wishlist of places that friends or couples keep together, so that when they ask "where should we go?" they pick from places they already saved · Users: Iranian friends and couples on a phone, Persian, right to left · Top tasks: 1. decide where to go now (filter, see high priority, pick one) 2. add a place in a few taps 3. mark a place visited and look back later

## North-star
**Telegram, chat list (iOS)** — chosen because its job matches: scanning a long vertical list of items on a phone, in Persian, and tapping one. Measured values are in `design-work/reference/telegram.md` (source: telegram.org/tour/screenshots, CC0). When this file is silent, follow Telegram.
Telegram does not cover: map, priority, type filter, the "pick one" action. Those are decided by JOB below.

## Principles (max 3)
- **Scan, don't decorate.** A place is one flat row: name, distance, type. — because the task is choosing from a list quickly, often 15+ places.
- **One accent, one meaning: "look here or act here".** — because only two things need attention: a high-priority place and the main actions.
- **Pick-one and add are always within reach.** — because deciding together (task 1) and saving fast (task 2) are the job.

## Tokens
Sizes are CSS px (= Telegram's pt). "measured" = taken from pixels of the Telegram screenshot; "estimate" = derived from glyph size, not measured exactly.

| Token | Value | Tag | Why |
|---|---|---|---|
| font.ui | Vazirmatn, one font for the whole app (file `src/fonts/Vazirmatn-Variable.woff2`) | ARBITRARY | Persian needs a Persian font (JOB); passes the criteria test (`design-work/mockups/fonts-test.png`). Kept for now; a Fontiran font may replace it later, so the family lives in one token |
| font.numeric | Persian digits, tabular figures (`font-variant-numeric: tabular-nums`) | JOB | users compare distances down a column |
| type.row-title, button | 17 / 600, black (button: coral on white, outlined) | REFERENCE | Telegram row name (estimate) |
| type.row-secondary | 15 / 400, grey | REFERENCE | Telegram preview line (estimate) |
| type.row-meta | 14 / 400, grey (the distance) | REFERENCE | Telegram time column (estimate) |
| type.marker, chip, tab-label | 13 / 600 · 14 / 400 · 11 / 400 | ARBITRARY | Telegram has no chips or markers; sizes chosen once |
| type.page-title | 28 / 600 | ARBITRARY | not measured from Telegram (its title is a small centred bar title); chosen once for a big list name |
| type.weights | two only: 400 and 600 | ARBITRARY | fewer weights, calmer screen |
| type.min-size | no text under 11 px | JOB | readable on a phone |
| space.scale | 4 · 8 · 10 · 16 · 20 | REFERENCE | the values that appear in Telegram's row (8 above/below the avatar, 10 inset and gaps, 20 badge) |
| row.height | 76, fixed | REFERENCE | measured |
| row.glyph | 60 circle, 10 from the edge, fill and icon from color.type-tint | REFERENCE (size) / JOB (colour) | Telegram avatar slot (measured); a type icon replaces the photo |
| row.text-start | 80 from the edge (10 + 60 + 10); the divider starts here | REFERENCE | measured |
| divider | 0.67 px hairline (color.divider), from the text edge to the screen edge | REFERENCE | measured |
| radius | circle for glyph and badge · 10 for buttons, search field, inputs · fully round for filter chips · 0 for rows | REFERENCE / ARBITRARY | circles and ≈10 search field from Telegram (estimate); chip shape is ARBITRARY, picked once |
| elevation | hairlines and fills, no shadows; sheets use a dim scrim | REFERENCE | Telegram has no shadows on rows or bars |
| color.bg | `#FFFFFF` page **and** bars (hairlines separate them) | ARBITRARY | owner's choice 2026-10-29: white page |
| color.text | `#2B1B14` warm brown-black (16.5:1 on white) | ARBITRARY | owner's choice 2026-10-29 (option ب): ties the text to the app icon |
| color.text-secondary | `#74625A` warm grey (5.8:1 on white) | JOB | AA for small Persian text; warm to match color.text |
| color.fill | `#F4EEE6` chips (unselected), search field, inputs, neutral glyphs | ARBITRARY | warm counterpart of the old `#EAEAEC` |
| color.divider | `#ECE4DA` hairline | ARBITRARY | warm counterpart of `#E4E4E6` |
| color.type-tint | restaurant `#F8E1D9` / icon `#9A3B26` · cafe `#F5E4BE` / `#7A5410` · sights `#D8E7EB` / `#2B6272` (icons 5.3–5.5:1 on their tint) | JOB | users scan and filter by place type; colour per category is the norm in saved-places apps (Polarsteps, Apple Maps; `design-work/reference/mobbin.md`) |
| color.type-tint (user-made types) | the next free tint from a fixed set of 6–8, each checked for 4.5:1; never grey, never coral | JOB | custom types need to be told apart too |
| color.list-tint | each list gets one tint from the same set, chosen when the list is made; shown on its glyph in "My lists" | JOB | owner's choice 2026-10-29 (option پ): tell lists apart at a glance |
| color.accent | `#C8402A` (5.0:1 on white, white text on it passes) | ARBITRARY | picked once from 3 options, locked |
| color.danger | `#A3123A` (7.8:1 on white) | JOB | moved away from the old `#C23B2B`, which was nearly identical to the accent |
| color.ok | `#3E7C4A` (5.0:1 on white) | REFERENCE | green is for a meaning (visited, success), as Telegram uses green for secret chats |
| nav.bottom | full-width bar, `#FBFBFC`, hairline on top, icon + label tabs: list · map · add; active = accent | REFERENCE | Telegram tab bar; no pill, no floating, no shadow |
| type.initial | 24 / 600, inside 60 px glyph circles | ARBITRARY | the one extra size; initials replace Telegram's photos |
| glyph.initial | circle with the first letter: lists use color.list-tint; people use the neutral color.fill | REFERENCE | Telegram avatar without a photo; colour only where it identifies a list |
| nav.top | inner screens: 17 / 600 centred title, back chevron on the right (RTL), coral text action on the left; top-level screens: 28 / 600 title on the right, action on the left | REFERENCE | Telegram navigation bar |
| field | 48 high, `#EAEAEC` fill, radius 10, 13 grey label above, no border; focus = coral 1.5 px border | REFERENCE | Telegram search field |
| sheet | white, top corners 10, over a 40 % black scrim, no handle | REFERENCE | Telegram sheet |
| dialog | 342 wide, white, radius 10, over the scrim; icon + words | JOB | danger rule 2 |
| button.variants | outline coral (main) · quiet grey (secondary) · danger (crimson outline + trash icon) · disabled (divider border, grey text) | ARBITRARY | picked at review, locked |
| toggle | 51 x 31, on = green `#3E7C4A`, knob white | REFERENCE | green means "on" |
| selection.radio | black ring, black centre dot (coral stays reserved) | ARBITRARY | accent usage rule |
| rating | five stars, black when filled, `#E4E4E6` when empty | ARBITRARY | accent usage rule |
| density | about 8 rows per screen | JOB | lists grow past 15 places; scanning must stay fast |
| motion | none on rows; sheets slide 0.22 s; respects reduced-motion | ARBITRARY | picked once |

## Accent usage
Allowed: the high-priority marker (dot + the words "اولویت بالا"), the high-priority pins on the map (larger, with a white centre dot, never colour alone), the selected filter chip, the outline of the "یکی برامون انتخاب کن" button (coral 1.5 px border and coral text on white, never a filled coral block), the active tab, text links, the keyboard focus ring.
Not allowed: icons and glyph fills, avatars, headers, dividers, card or row backgrounds, decoration of any kind.
There is **one** accent colour. Do not add a second.

### Accent vs danger (the four rules)
Coral and red can look alike, so:
1. **Danger never appears on the list screen.** Delete and error live in the confirmation sheet and in form errors, never next to the coral marker.
2. **Danger always comes with an icon and words**, never colour alone (for example a warning icon and "حذف شود؟").
3. **Danger is crimson `#A3123A`**, never the old `#C23B2B`.
4. **High priority is a dot plus the words "اولویت بالا"**, never a bare coloured shape.
Consequence: do not assume "red means danger" anywhere in the app.

## Screen priorities
### List screen (`/l/[listId]`)
Primary: place name (bold, one line) · Secondary: distance (right edge in Persian, i.e. the left side, grey, tabular digits), type · city (grey second line), high-priority marker (only when high), type filter chips, "pick one for us", add place, list/map switch · Tertiary (moved away): visited count and history link, member avatars and list settings, advanced filters (priority, status, has location), address, note, source link, who added it · Removed: the "معمولی" label, the alternating thumbnail colours, the shadowed card, decorative coral.

Structure (owner's pick, 2026-10-29): header (list name, counts) · type filter chips · **map strip** (about 170 px tall, pins for the places in the current filter; high-priority pins coral, others grey) · list rows · fixed "pick one" button · bottom bar with two tabs: list and add. There is no separate map tab. **Tapping the map enlarges it** to a full-height view with the same pins and a close control; tapping a pin shows that place's row. The map strip's rows-visible cost (about 4 rows instead of 8) is accepted.

Row anatomy (Persian, mirrored from Telegram): glyph circle on the right · line 1: name (right) and distance (left) · line 2: type · city · bottom left: priority marker if high.

### List screen states
Designed in Figma (frames "State · …", page 1, y=10000); image `design-work/mockups/list-states.png`.
- **Loading:** flat grey skeleton rows and a grey map block, same 76 px rhythm; "pick one" disabled (grey border, grey text). No spinner.
- **No results for a filter:** the selected chip stays visible; one sentence naming the filter, one grey explanation, one coral text link "پاک کردن فیلتر"; map shows no pins; "pick one" disabled.
- **Empty list (no places yet):** no chips, no map, no pick bar; a title, one grey sentence, one outlined coral button "اولین جا رو اضافه کن". No illustration tile.
- **A place without a location:** stays in the list with "بدون موقعیت" in the distance slot; absent from the map; one grey note under the map strip.
- **Map could not load:** the strip becomes a bordered message ("نقشه بارگذاری نشد", reassurance that the list works, coral text link "تلاش دوباره"). The list below keeps working.
Disabled = divider-grey border with secondary-grey text (exempt from the contrast rule as inactive).

## Screen priorities (all other screens)
Figma: page "DESIGN.md · screens". Index with Figma ids and code routes: `design-work/screens.md`.
- **Welcome:** Primary: the "شروع کنیم" button · Secondary: three one-line steps, sign-in link · Tertiary: none · Removed: illustrations, carousel.
- **Sign in (email):** Primary: email field and send code · Secondary: hint that no password is needed · Tertiary: phone sign-in ("به‌زودی"), terms line · Removed: phone number as the default path.
- **Email code / SMS code:** Primary: the code boxes · Secondary: confirm button, resend timer · Tertiary: edit email or number, spam hint.
- **Sign in (username/password):** Primary: the two fields and sign in · Secondary: show password · Tertiary: link back to the email code. Behind flag `PASSWORD_LOGIN`.
- **Onboarding name:** Primary: the name field · Secondary: continue · Removed: everything else.
- **Join invite:** Primary: who invited you and to which list · Secondary: preview of 3 places, join button · Tertiary: what joining allows, sign-in note.
- **My lists:** Primary: list name · Secondary: counts, "N اولویت بالا" marker, new-list action · Tertiary: account (tab bar) · Removed: coloured avatars, cards.
- **Empty lists:** Primary: "ساخت اولین لیست" · Secondary: "لینک دعوت دارم" · Removed: illustration tile.
- **Create list:** Primary: list name · Secondary: who it is for, place types, create button · Tertiary: hints.
- **Profile:** Primary: who you are (name, email) · Secondary: weekly reminder toggle, display name, place types · Tertiary: log out (danger, icon + words).
- **Manage types:** Primary: the type names · Secondary: place counts, edit, add type · Tertiary: reorder handle, deletion note.
- **Filters sheet:** Primary: type chips · Secondary: priority, status, distance, show-results button · Tertiary: clear.
- **Pick for us:** Primary: the chosen place's name · Secondary: distance, type, high-priority marker, "بریم!" · Tertiary: note quote, "یکی دیگه", change filter.
- **Visited history:** Primary: "N جا رو با هم رفتیم" and the places · Secondary: date and stars, type filter · Tertiary: counts by type.
- **Delete confirm:** Primary: the question naming the place · Secondary: delete (danger) and cancel · Tertiary: the 30-day undo sentence.
- **Add place:** Primary: the search field and results · Secondary: paste a link, drop a pin · Tertiary: the list name.
- **No results (search):** Primary: "چیزی پیدا نکردیم" · Secondary: three other ways, numbered.
- **Paste link:** Primary: the link field and what was read from it · Secondary: place name, continue · Tertiary: clear, hint.
- **Pin drop:** Primary: the map and the pin · Secondary: address, confirm · Tertiary: place name field (optional).
- **Place form:** Primary: type and priority · Secondary: note, link, save · Tertiary: change the location.
- **Place details:** Primary: the place name · Secondary: map strip, priority marker and status, address and distance, "رفتیم" · Tertiary: note, added-by, source link, navigate, edit, delete.
- **Mark visited sheet:** Primary: the rating · Secondary: date, note, "دوباره هم بریم؟", save.
- **Place visited:** Primary: the place name and "رفتیم" · Secondary: our rating and note · Tertiary: earlier visits, "دوباره هم بریم".
- **List settings:** Primary: members and the list name · Secondary: the five permission rules · Tertiary: delete list (danger, icon + words).
- **Permission picker:** Primary: the question and three options · Secondary: save. The same picker serves all five rules.
- **Invite:** Primary: the invite link and copy · Secondary: share targets, share button · Tertiary: validity, revoke and create a new link.
- **Error (full page):** Primary: what happened, reassurance that nothing was lost · Secondary: retry.
- **Unsubscribe:** Primary: the result sentence · Secondary: button to the account page.

Not designed (separate pieces of work): dark mode, tablet and laptop layouts, the landing page for visitors of the domain, an edit-place screen (it reuses the place form unchanged).

## Never-list
- A shadowed or rounded card around each place (audit rows 19, 21).
- Thumbnail colours that alternate by row or carry no meaning (row 17).
- A label on every row for the default value, such as "معمولی" (row 24).
- Coral on glyphs, avatars, headers or decoration (rows 13, 15); a second accent colour.
- Text lighter than 4.5:1 on its background, including Telegram's `#8E8E93` for text.
- Meaning carried by colour alone (priority, danger, visited).
- A floating, pill-shaped or shadowed tab bar.
- The same coral text link repeated on every row of a list (use a quiet chevron; the row itself is the action).
- Black or coloured icons and stars for secondary details in list rows (they stay grey; black only where that value is the primary content).
- "Pick one for us" or "add" placed below the list where it scrolls away.
- Purple-blue gradients, decorative blur blobs, gradient text, emoji as icons, nested cards, everything fully rounded.
- Inter or any default font swapped in without a reason; digits that are not Persian and tabular in lists.
