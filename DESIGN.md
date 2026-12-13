# DESIGN.md

Status: approved by the owner; colour system switched to Radix Colors on 2026-10-30. Figma page "DESIGN.md · screens" follows this file. Applied in code on 2026-10-30: role tokens in `src/app/globals.css` (Radix values in `src/app/radix-colors.css`, light and dark), shared components in `src/components/ui.tsx`, type and list colours in `src/lib/type-colors.ts`.
Copy: all Persian UI text follows [docs/ux-writing.md](docs/ux-writing.md) (voice, vocabulary, mechanics).

## Product job
A shared wishlist of places that friends or couples keep together, so that when they ask "where should we go?" they pick from places they already saved · Users: Iranian friends and couples on a phone, Persian, right to left · Top tasks: 1. decide where to go now (filter, see what everyone said «بریم» to, pick one) 2. add a place in a few taps 3. mark a place visited and look back later

## North-star
**Telegram, chat list (iOS)** — chosen because its job matches: scanning a long vertical list of items on a phone, in Persian, and tapping one. Measured values are in `design-work/reference/telegram.md` (source: telegram.org/tour/screenshots, CC0). When this file is silent, follow Telegram.
Telegram does not cover: map, the members' «بریم» seats, type filter, the "pick one" action. Those are decided by JOB below.

## Principles (max 3)
- **Scan, don't decorate.** A place is one flat row: name, distance, type. — because the task is choosing from a list quickly, often 15+ places.
- **One accent, one meaning: "look here or act here".** — because only two things need attention: a place every member wants (on the map) and the main actions.
- **Pick-one and add are always within reach.** Both live in the list screen's bottom bar, one tap away on every list state. — because deciding together (task 1) and saving fast (task 2) are the job.

## Tokens
Sizes are CSS px (= Telegram's pt). "measured" = taken from pixels of the Telegram screenshot; "estimate" = derived from glyph size, not measured exactly.

| Token | Value | Tag | Why |
|---|---|---|---|
| font.ui | Vazirmatn, one font for the whole app (file `src/fonts/Vazirmatn-Variable.woff2`) | ARBITRARY | Persian needs a Persian font (JOB); passes the criteria test (`design-work/decisions/fonts-test.png`). Kept for now; a Fontiran font may replace it later, so the family lives in one token |
| font.numeric | Persian digits, tabular figures (`font-variant-numeric: tabular-nums`) | JOB | users compare distances down a column |
| type.row-title, button | 17 / 600, mauve-12 (button: tomato-11 on the page colour, outlined) | REFERENCE | Telegram row name (estimate) |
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
| color.system | [Radix Colors 3.0](https://www.radix-ui.com/colors), light and dark scales; values cached in `scripts/radix/` and generated into `src/app/radix-colors.css` by `scripts/build-radix-colors.mjs` | REFERENCE | owner's choice 2026-10-30: colours come from one tested system with fixed step roles, not hand-picked hex values |
| color.steps | 1 page and bars · 2 subtle background · 3 fills (chips, fields, glyphs, tints) · 6 dividers and field borders · 7 tint borders · 9 solid (map pins) · 11 coloured text, icons, secondary text · 12 main text | REFERENCE | Radix's documented step roles |
| color.grey | **mauve** (Radix pairing for tomato): bg mauve-1 `#fdfcfd` · fill mauve-3 `#f2eff3` · divider mauve-6 `#dbd8e0` · text-secondary mauve-11 `#65636d` (5.8:1) · text mauve-12 `#211f26` (15.9:1) | REFERENCE | the grey is chosen by Radix's accent pairing, not by taste; replaces the warm brown greys |
| color.accent | **tomato**: text, outlines, links, active tab = tomato-11 `#d13415` (4.9:1); map pins = tomato-9 `#e54d2e` | REFERENCE | tomato is the Radix scale closest to the earlier coral `#C8402A` |
| color.selected | selected chip or segment = fill tomato-11, text mauve-1 (light 5.0:1, dark ≈9:1) | JOB | Radix step 9 with white text is 3.9:1, too low for 14 px labels |
| color.type | place types use steps 3 (background), 11 (icon/text), 7 (border on a selected chip): restaurant **orange**, cafe **amber**, sights **teal** | JOB + REFERENCE | users scan and filter by type; colour per category is the norm in saved-places apps (`design-work/reference/mobbin.md`) |
| color.type (user-made) | next free scale in this order: plum, iris, grass, cyan, pink, jade; never grey, never tomato, never crimson | JOB | custom types must be told apart; tomato and crimson carry meaning |
| color.list | each list gets one scale from the same order (plum, iris, grass, …), shown on its glyph in "My lists" (3 / 11) | JOB | tell lists apart at a glance |
| color.danger | **crimson**-11 `#cb1d63` (5.3:1), background crimson-3 | JOB | must not look like the tomato accent (danger rules below) |
| color.ok | **green**-11 `#218358` (4.6:1) | REFERENCE | green means done or on |
| color.dark | same roles on the Radix dark scales (e.g. bg mauve-1 `#121113`, text mauve-12 `#eeeef0`, accent tomato-11 `#ff977d`); in Figma as mode "Dark" of the `DESIGN.md` collection. **Light is the default**; the account screen's «حالت نمایش» offers روشن (light), تیره (dark) and خودکار (follows the phone's light/dark setting), saved per device (`src/lib/theme.ts`) (owner, 2026-10-30) | REFERENCE | dark values come from the system; no separate design pass |
| nav.bottom | full-width bar, mauve-1, hairline on top, icon + label tabs; active = accent. List screen, right to left: «لیست» · «یکی انتخاب کن» (dice) · «افزودن جا» (only for members who can add); pick-one opens its screen with the current filter, is never the active tab, and is disabled (die in mauve-6, label stays mauve-11) when nothing is there to pick. My lists: «لیست‌ها» · «حساب» | REFERENCE | Telegram tab bar; no pill, no floating, no shadow. Pick-one moved into the bar on the owner's pick, 2026-11-10 (#232, #242) |
| type.initial | 24 / 600, inside 60 px glyph circles | ARBITRARY | the one extra size; initials replace Telegram's photos |
| glyph.initial | circle with the first letter: lists use color.list-tint; people use their own colour (people's colours, below) | REFERENCE | Telegram avatar without a photo; colour only where it identifies a list or a person |
| color.people | a person's seat: step 3 fill, step 11 initial. Each person has a home scale from the six user-made scales in color.type's order (plum, iris, grass, cyan, pink, jade), chosen from the account id. Inside a list colours are distinct for up to six members: given in joining order, creator first, a member keeps their home scale unless an earlier member has it, else takes the next free scale after it in that order; from the seventh member on, the home scale (repeats accepted). Derived from the current members each time, never stored, so one person can differ between lists and a later member's colour can change when an earlier one leaves (owner, 2026-11-10, #240; `listColours` in `src/lib/people.ts`) | JOB | two members with the same initial must still be told apart in a list |
| seat | a member's want on a place (#240): 24 px on rows (Figma `Seat/row`), 40 px in the members strip and place details (`Seat/person`). Empty (your own only): dashed mauve-11 ring with your initial · «بریم»: color.people fill · «حتماً بریم»: a solid step 11 disc at the full seat size with the initial in the page colour; no gap, no second ring, no border (owner, 2026-11-10, #240). Strength is never hue alone: a pale fill with a dark initial becomes a dark fill with a light initial, an inversion that holds in greyscale, and screen readers get the level in words · «+N»: mauve-3 with mauve-11, «+» left of the digit. Overlapping seats keep a page-colour outline; others overlap by 7 on rows and by 10 in the strip and in details; your own seat keeps 8 from them in details. Your seat's hit area is at least 44 × 44 | JOB | who wants a place, at a glance, without words on every row |
| nav.top | inner screens: 17 / 600 centred title, back chevron on the right (RTL), accent text action on the left; top-level screens: 28 / 600 title on the right, action on the left | REFERENCE | Telegram navigation bar |
| field | 48 high, mauve-3 fill, radius 10, 13 mauve-11 label above, no border; focus = tomato-11 1.5 px border | REFERENCE | Telegram search field |
| sheet | mauve-1, top corners 10, over a 40 % mauve-12 scrim, no handle | REFERENCE | Telegram sheet |
| dialog | 342 wide, mauve-1, radius 10, over the scrim; icon + words | JOB | danger rule 2 |
| button.variants | outline tomato-11 (main) · quiet mauve-3 fill (secondary) · danger (crimson-11 outline + trash icon) · disabled (mauve-6 border, mauve-11 text) | ARBITRARY | picked at review, locked |
| toggle | 51 x 31, on = green-9, knob white | REFERENCE | green means "on" |
| selection.radio | mauve-12 ring and centre dot (the accent stays reserved) | ARBITRARY | accent usage rule |
| rating | five stars, mauve-12 when filled, mauve-6 when empty | ARBITRARY | accent usage rule |
| density | about 8 rows per screen | JOB | lists grow past 15 places; scanning must stay fast |
| motion | none on rows, with one exception: the first time a member opens a list in which they have no «بریم», the first empty seat grows and settles three times (0.9 s each), once per list and device; sheets slide 0.22 s; all of it off under reduced motion | ARBITRARY | picked once; the first empty seat has a dismissible inline hint (#270) above the rows. The hint remains readable with reduced motion. |
| message.brief | the bottom message (toast) above the bar for 2.6 s: «حتماً بریم» when your seat becomes «حتماً بریم»; «هر دو گفتید بریم» / «همه گفتید بریم» when your tap completes agreement; nothing on a plain tap, nothing on a one-member list (the seat and the words beside it already say «حتماً بریم»; product, 2026-11-10), and nothing about telling anyone. A short vibration on a tap, a double one for «حتماً بریم», where the browser has it; nothing depends on it | JOB | the moment of agreement is the one worth a word (#240) |

## Accent usage
Allowed: the accent pins on the map for places every member said «بریم» to, or on a one-member list «حتماً بریم» (larger, with a white centre dot, never colour alone; the pin's accessible name says it in words), the selected filter chip, the outline of main buttons (button.variants: tomato-11 1.5 px border and text on the page colour, never a filled block), the active tab, text links, the keyboard focus ring.
Not allowed: icons and glyph fills, avatars and seats, headers, dividers, card or row backgrounds, decoration of any kind.
There is **one** accent colour. Do not add a second.
The app icon is outside this rule: it lives on the phone's home screen, not inside a screen, and is a mauve-1 bookmark pointing at a dot on a full tomato-11 field (drawn by `scripts/build-icons.mjs`, decision in `docs/adr/0003-logo-bookmark-and-dot.md`). The logotype, the name in Lalezar beside the mark, lives in `public/brand/` and follows the same exception.

### Accent vs danger (the four rules)
Coral and red can look alike, so:
1. **Danger never appears on the list screen.** Delete and error live in the confirmation sheet and in form errors, never next to the accent marker.
2. **Danger always comes with an icon and words**, never colour alone (for example a warning icon and "حذف شود؟").
3. **Danger is Radix crimson** (crimson-11 text and outline), never red or tomato.
4. **The accent pin is a larger pin with a centre dot and words for screen readers**, never a bare coloured shape. (Until #240 this rule was the «اولویت بالا» marker, now removed.)
Consequence: do not assume "red means danger" anywhere in the app.

## Screen priorities
### List screen (`/l/[listId]`)
Primary: place name (bold, one line), your own seat on each row · Secondary: distance (right edge in Persian, i.e. the left side, grey, tabular digits), type · city (grey second line), the other members' seats, the members strip, type filter chips, "pick one for us", add place, list/map switch, share the list · Tertiary (moved away): visited count and history link, list settings, advanced filters (status, has location), address, note, source link, who added it · Removed: the "معمولی" label, the «اولویت بالا» marker and every priority choice (#240), the alternating thumbnail colours, the shadowed card, decorative accent colour.

Order (#239, #240): places every member wants, then the weighted count («بریم» 1, «حتماً بریم» 2), then newest; a one-member list: «حتماً بریم» first, then newest. A tap never moves a row; the new order applies the next time the list loads. Old links with a `priority` filter open the list unfiltered.

Members strip (under the list name): 40 px seats in people's colours, creator first, one each up to four members, then three and «+N»; beside them «فقط تو» · «سارا و تو» · «تو و N نفر دیگه». On a one-member list a dashed empty seat with + opens the invite page, for a member allowed to invite («دعوت به لیست»).

Structure (owner's pick, 2026-10-29): header (top row: back to My lists on the right, list settings on the left, owner 2026-10-30, and at the far left a share icon that opens the invite page, only for members allowed to invite, owner 2026-11-01; then list name, counts) · type filter chips · **map strip** (about 170 px tall, pins for the places in the current filter; the accent pin (tomato-9, larger, white centre dot) for places every member wants, on a one-member list «حتماً بریم»; others mauve-9) · list rows · bottom bar with three tabs: list, pick one, add (owner 2026-11-10, #242; the fixed "pick one" button above the bar is gone). There is no separate map tab. **Tapping the map enlarges it** to a full-height view with the same pins and a close control; tapping a pin shows that place's row. The map strip's rows-visible cost (about 4 rows instead of 8) is accepted.

Row anatomy (Persian, mirrored from Telegram): glyph circle on the right · line 1: name (right) and distance (left) · line 2: type · city, and at the left edge under the distance the seats; the row stays 76 px (round 7, A9). Your own seat is always leftmost and is the only control on the row besides the row itself: one tap moves it empty → «بریم» → «حتماً بریم» → empty; its accessible name says what the tap does: «بریم: {نام جا}» · «حتماً بریم: {نام جا}» · «برداشتن بریم: {نام جا}». Other members who want it, the one who added it first: one or two seats; three or more: one seat and «+N»; on a list of three or more, the word «همه» when every member wants it. One-member list: no seat, except your solid seat on a place you marked «حتماً بریم». Visited places show no seats.

### List screen states
Designed in Figma (frames "State · …" on page "DESIGN.md · screens", ids in `design-work/screens.md`).
- **Loading:** flat grey skeleton rows and a grey map block, same 76 px rhythm; the shared skeleton (`src/app/loading.tsx`) has no bottom bar, so there is nothing to tap until the list arrives. No spinner.
- **No results for a filter:** the selected chip stays visible; one sentence naming the filter, one grey explanation, one accent text link "پاک کردن فیلتر"; map shows no pins; "pick one" in the bar disabled.
- **Empty list (no places yet):** no chips, no map; "pick one" in the bar disabled; a title, one grey sentence, one outlined accent button "اولین جا رو اضافه کن". No illustration tile.
- **A place without a location:** stays in the list with "بدون موقعیت" in the distance slot; absent from the map; one grey note under the map strip.
- **Map could not load:** the strip becomes a bordered message ("نقشه بارگذاری نشد", reassurance that the list works, accent text link "تلاش دوباره"). The list below keeps working.
Disabled = divider-grey border with secondary-grey text (exempt from the contrast rule as inactive).

## Screen priorities (all other screens)
Figma: page "DESIGN.md · screens". Index with Figma ids and code routes: `design-work/screens.md`.
- **Welcome** (the root address for signed-out visitors; it is also the landing page, #29): Primary: the "شروع کنیم" button · Secondary: the full-screen illustration (Tehran neighbourhood, two friends, three pins in the type colours), headline and one line; below the first screen, three numbered steps under «چطوری کار می‌کنه؟» (save places · share the list with an invite link · filter by type or distance, then «رفتیم») · Tertiary: the policy links and «پشتیبانی» (the Telegram support bot, because someone who cannot sign in needs it most; the same footer is on both sign-in screens; #193) · Removed: logo and app name, carousel, a second "شروع کنیم" after the steps, «یکی برامون انتخاب کن» as a selling point (owner: picking from the list by eye is easy; it is not a headline feature). Layout (owner's choice 2026-10-30, option ن): picture fills the screen; a fade of mauve-12 (`#211f26`, 0 → 88 %) from mid-screen down carries white text and a white button with tomato-11 text. This is the only screen with white text or a white button. Steps (owner's pick B on 2026-11-06, after first choosing a separate landing layout, ج; `design-work/decisions/landing-29/`): on the page colour below the picture; step numbers sit in 44 px mauve-3 circles (ARBITRARY); the section title uses type.row-title, and each step's hairline runs from its text edge to the screen edge. Images are made with the Weave tool «BahamBerim illustration style» (`design-work/screens.md`), never ad hoc.
- **Sign in (email):** Primary: email field and send code · Tertiary: terms line · Removed (owner, 2026-10-30): the code/no-password hint (the page and button already say it), the "phone sign-in · coming soon" line, phone number as the default path.
- **Email code / SMS code:** Primary: the code boxes · Secondary: confirm button, resend timer · Tertiary: edit email or number, spam hint.
- **Sign in (username/password):** Primary: the two fields and sign in · Secondary: show password · Tertiary: «رمز عبور رو فراموش کردی؟», link back to the email code. Sign-up adds name and email (no hint under the email field: owner, 2026-11-08, #223), then a code step «تأیید ایمیل» before the account exists. Behind flag `PASSWORD_LOGIN`.
- **Reset password** (#6): Step 1 Primary: email field and send code · Secondary: the email registered at sign-up or in «حساب من». «ایمیل ثبت نکردم» opens support instructions and a recovery key field for older accounts (#285). Step 2 Primary: code and new password fields, «تغییر رمز و ورود» · Tertiary: «ایمیل رو اشتباه زدم», spam hint. Behind flag `PASSWORD_LOGIN`.
- **Onboarding name:** Primary: the name field · Secondary: continue · Removed: everything else.
- **Join invite:** Primary: who invited you and to which list · Secondary: preview of 3 places, join button · Tertiary: what joining allows, sign-in note.
- **My lists:** Primary: list name · Secondary: counts, new-list action · Tertiary: account (tab bar) · Removed: the «N اولویت بالا» count (#240; nothing replaces it), people's avatars on the list rows (the list's own coloured initial stays), cards.
- **Empty lists:** Primary: "ساخت اولین لیست" · Secondary: "لینک دعوت دارم" · Removed: illustration tile.
- **Create list:** Primary: list name · Secondary: place types, create button · Tertiary: hints · Removed (owner, 2026-10-30): "این لیست برای کیه؟" (همراه / دوست / خانواده / تنهایی); the answer was stored as `audience` and nothing in the product used it.
- **Profile:** Primary: who you are (name, email) · Secondary: display name, «اعلان‌ها» (value: which channels can bring news, opens Notifications), display mode («حالت نمایش»: روشن · تیره · خودکار, default روشن), place types (one list: its types; several: choose the list) · Tertiary: one untitled group above log out, as in Telegram's settings («Ask a Question · FAQ»): «پیام به پشتیبانی» (support bot) and «کانال با هم بریم» (channel), each with a grey icon because they leave the app (owner's pick B, 2026-11-07, #193; Mobbin notes on the issue); log out (danger, icon + words).
- **Notifications:** Primary: the per-kind switches, in one section per channel: «روی گوشی» and «ایمیل» (place added · removed · «رفتیم» or back to to-do; email adds the weekly reminder) · Secondary: the lead line saying only other members' changes are sent · Tertiary: none. A channel that is not ready shows its one setup step instead of its switches (quiet button «فعال‌سازی» or «افزودن ایمیل», or the line for a blocked phone or an iPhone that has not installed the app); no master switch on either channel (owner, 2026-11-05, #150; Mobbin notes in `design-work/reference/mobbin.md`).
- **Manage types:** Primary: the type names · Secondary: place counts, edit, add type · Tertiary: reorder handle, deletion note.
- **Filters sheet:** Primary: type chips · Secondary: status, distance, show-results button · Tertiary: clear · Removed: the «اولویت» group (#240).
- **Pick for us:** Primary: the chosen place's name · Secondary: distance, type, who said «بریم» (up to two seats and «سارا و رضا هم گفتن بریم»; «هم» only when you said it too), "بریم!" · Tertiary: note quote, "یکی دیگه", change filter. Any to-do place in the filter can come up; each has weight 1 plus 1 per «بریم» and 2 per «حتماً بریم».
- **Visited history:** Primary: "N جا رو با هم رفتیم" and the places · Secondary: date and stars, type filter · Tertiary: counts by type.
- **Delete confirm:** Primary: the question naming the place · Secondary: delete (danger) and cancel · Tertiary: the 30-day undo sentence.
- **Add place:** Primary: the search field and results · Secondary: paste a link, drop a pin · Tertiary: the list name.
- **No results (search):** Primary: "چیزی پیدا نکردیم" · Secondary: three other ways, numbered.
- **Paste link:** Primary: the link field and what was read from it · Secondary: place name, continue · Tertiary: clear, hint.
- **Pin drop:** Primary: the map and the pin · Secondary: address, confirm · Tertiary: place name field (optional).
- **Place form:** Primary: type · Secondary: note, link, save · Tertiary: change the location · Removed: «اولویت» (#240).
- **Place details:** Primary: the place name · Secondary: map strip, status, the seats at 40 px with their words (round 7, B1 to B7: «سارا گفته بریم» · «سارا و مینا گفتن بریم» · «تو و سارا گفتید بریم» · «هر دو گفتید بریم» · …; only a line about a single person carries «حتماً») and a quiet «حتماً بریم» button while your own level is «بریم» (one-member list: until it is «حتماً بریم»), address and distance, "رفتیم" · Tertiary: note, added-by (in the adder's colour), source link, navigate, edit, delete. More than three others: two seats and «+N».
- **Mark visited sheet:** Primary: the rating · Secondary: date, note, "دوباره هم بریم؟", save.
- **Place visited:** Primary: the place name and "رفتیم" · Secondary: our rating and note · Tertiary: earlier visits, "دوباره هم بریم".
- **List settings:** Primary: members and the list name · Secondary: the five permission rules · Tertiary: delete list (danger, icon + words).
- **Permission picker:** Primary: the question and three options · Secondary: save. The same picker serves all five rules.
- **Invite:** Primary: the invite link and copy · Secondary: QR code, share button · Tertiary: validity, revoke and create a new link.
- **Error (full page):** Primary: what happened, reassurance that nothing was lost · Secondary: retry.
- **Unsubscribe:** Primary: the result sentence · Secondary: button to the account page.

Dark mode: defined by the Radix dark scales (mode "Dark" in Figma); screens are not drawn separately. Light by default; dark or automatic is chosen on the account screen. Not designed (separate pieces of work): tablet and laptop layouts, an edit-place screen (it reuses the place form unchanged).

## Never-list
- A shadowed or rounded card around each place (audit rows 19, 21).
- Thumbnail colours that alternate by row or carry no meaning (row 17).
- A label on every row for the default value, such as "معمولی" (row 24).
- Tomato on glyphs, avatars, headers or decoration (rows 13, 15); a second accent colour.
- A colour that is not a step of a Radix scale, or a step used outside its role (for example step 9 under small white text).
- Text lighter than 4.5:1 on its background, including Telegram's `#8E8E93` for text.
- Meaning carried by hue alone (a strong want is the pale-to-dark inversion of the seat plus words for screen readers; agreement on the map is the larger pin with its centre dot; danger; visited).
- A floating, pill-shaped or shadowed tab bar.
- The same accent text link repeated on every row of a list (use a quiet chevron; the row itself is the action).
- Black or coloured icons and stars for secondary details in list rows (they stay grey; black only where that value is the primary content).
- "Pick one for us" or "add" placed below the list where it scrolls away.
- A field, question, choice or setting whose answer nothing in the product uses (no screen, rule, email or wording changes because of it). Every input needs a named consumer before it is designed; ask later, when the feature that uses it exists. Example removed: the list "audience" question.
- Purple-blue gradients, decorative blur blobs, gradient text, emoji as icons, nested cards, everything fully rounded.
- Inter or any default font swapped in without a reason; digits that are not Persian and tabular in lists.
