# Mobbin references (found 2026-10-29 through the Mobbin MCP)

Purpose: ground the colour, type and spacing choices for the list screen in real apps with the same job (a list of saved places). For our own reference only; do not copy any app's screens or assets. Images are in `design-work/reference/mobbin/` (PNG and WebP); original links are on Mobbin.

| App | What it shows | What we can learn (my reading of the images) | Link |
|---|---|---|---|
| Polarsteps · Saved spots | rows of saved places, each with a **coloured rounded tile per category** (orange restaurant, purple stay, pink sights) and a small category label in the same colour | colour per place type is an established pattern for saved places; they use strong fills with white icons | https://mobbin.com/screens/71a3e19d-88a3-4f46-bb8a-ec527ff3c4a1 |
| Apple Maps · Saved Places | a grouped list; **round glyphs coloured per category** (blue, brown, green), name in semibold, "type · area" in grey, three-dot menu | same pattern in the OS-level reference: category colour lives in the glyph, text stays neutral | https://mobbin.com/screens/8fc328d1-a084-4b42-b6e3-59faad43c220 |
| Places · Saved list | warm cream page, serif section heading, photo thumbnails, "name · area" and a grey type line | warm neutrals instead of cool grey in a curated-places app; photos carry the colour there (we have no photos) | https://mobbin.com/screens/050c2717-d351-4a49-8db9-d631cb34d043 |
| Placify · list | cream page, serif title, emoji as category glyph, small filter chips | warm page and compact chips; emoji glyphs are on our never-list | https://mobbin.com/screens/d926bfc8-9f5e-4f6c-975a-3f7fbcff2d42 |
| corner · your places | map on top, list below as a sheet, "eat / café" chips, bold geometric title | the same structure as our chosen layout (map strip + list); confirms the pattern | https://mobbin.com/screens/f3fd6510-7bf9-425e-949e-61df09ad898a |
| Mozi · My plans | warm off-white page, white cards, one black round add button | warm neutrals with one strong control; we use no cards | https://mobbin.com/screens/5e742965-0275-4d50-abf0-9cc952074cf1 |

## What Mobbin cannot tell us

- No Persian or right-to-left app came up (a search for Snapp returned Lyft, Gojek, Careem, Grab, Waymo and Uber). So type sizes and font choice for Persian cannot be taken from Mobbin; they were decided by our own comparison (font criteria test `design-work/decisions/fonts-test.png`; sizes kept as in DESIGN.md).
- The category colours seen there are saturated; ours are soft tints with a dark icon. That is a calmer variant, not a copy.

## Effect on the open decisions

- Colour: supports C (warm neutrals + a colour per place type), since both the colour-per-category glyph and the warm page are used by real saved-places apps.
- Layout: corner confirms map-on-top + list.
- Type and spacing: no evidence from Mobbin; decide from our own sheets.

## Welcome screen (found 2026-10-30)

Images: `reference/mobbin/welcome-*.webp`.

| App | What it shows | Link |
|---|---|---|
| Tripsy | a picture of the product (list rows with a coloured circle per category), one headline, one line, one button | https://mobbin.com/screens/a748e831-0f9c-4c68-a5ef-695ff6029306 |
| Mindtrip | the app's own collections screen as the picture, headline "Stay Organized", one button | https://mobbin.com/screens/6fb7c000-9053-486b-9621-d4e80e229867 |
| Pangea | phone with the plans list, headline, page dots, one button | https://mobbin.com/screens/430c31d2-b130-42bb-8bcf-a067ff971a69 |
| Bond | a few friend rows as the picture, "Find your friends" | https://mobbin.com/screens/6ae1a704-942b-45df-92d1-e4945b3e0589 |
| Canopi | "Share moments with your friends", a strip of feature tiles (date, location, tasks) | https://mobbin.com/screens/8e746a37-5665-47f4-9c2b-c04fd308be35 |
| Polarsteps | a map with a route and photo pins, two buttons | https://mobbin.com/screens/54d796cf-e760-429e-83d5-0c1d0afb7e1d |
| BlaBlaCar | photo of two people, headline, sign up + "Log in" link | https://mobbin.com/screens/07054a55-35f9-4ecb-9f03-eec1b3fdfeab |

Common pattern (my reading): the top half is a picture of what the app does, usually the app's own UI; then a headline of one line or two, one short sentence, one main button at the bottom and a sign-in link. None of them uses a numbered list of steps (our current screen does). Outcome: the Welcome screen became a full-screen illustration with text on a fade (`decisions/welcome-on-picture.png`, option ن).

## Logos on splash screens (2026-10-30)

Searched iOS splash screens for travel/places apps and social "plans with friends" apps. An "Arabic script logo" search returned nothing.

| Pattern | Examples | Fit for us |
|---|---|---|
| Plain wordmark + one coloured detail | [Trip.com](https://mobbin.com/screens/e6f02fb1-cb7b-4830-a5eb-843926265e34) (dot), [Marriott Bonvoy](https://mobbin.com/screens/21122b49-b0a0-46bd-8b7b-48802f1efdf1) (bar under o), [Agoda](https://mobbin.com/screens/affaad32-4fe2-4713-a7ec-e37174dfd181) (dots) | round 1, option ب (tomato ب dots) |
| One drawn joining stroke in a plain wordmark | [Bloom](https://mobbin.com/screens/d595904b-33c6-432c-89ae-abb2017aa845) (l loops into oo), [Weverse](https://mobbin.com/screens/03f998b3-ea00-473c-a5cf-3947eda2a0ca) | round 2, ل۱ |
| Bold symbol built from the wordmark's own heavy rounded strokes | [Eventbrite](https://mobbin.com/screens/f8f22cec-0883-4bc6-a9e8-11774da82367), [Tock](https://mobbin.com/screens/673ebb32-d073-46e6-a925-79db1658414a), [Polarsteps](https://mobbin.com/screens/30af3d64-db57-42ea-8c73-e2acbe750237), [Trainline](https://mobbin.com/screens/b3891393-dfbf-4d27-b8d1-0be6b33feffc) | round 2, ن۲ «با», but much heavier |
| "Two of us" symbol | [Paired](https://mobbin.com/screens/24a5be8c-dc8c-46c3-a0ce-6ff68f6fd505) (heart in two halves), [Wanderlog](https://mobbin.com/screens/219e99b4-3fc5-469d-a661-c1f45553d957) (linked loops) | idea only; heart is on our rejected list |

Notes: every logo is one solid colour (white on brand colour, or brand colour on white). Symbols are as heavy as the letters next to them. Wanderlog is a trip-planning app in nearly our tomato with a looped symbol: avoid loop marks in tomato.

## Notification settings: phone and email per kind (2026-11-05, #150)

Images: `reference/mobbin/notif-*.webp`. Searched iOS for notification settings with push and email per kind, and collaboration apps' notification preferences (23 screens).

| Pattern | Examples | Fit for us |
|---|---|---|
| One section per channel | [Gentler Streak](https://mobbin.com/screens/33a9da03-3400-445d-9e4e-943e33d1f2de) (email section starts with the address), [Too Good To Go](https://mobbin.com/screens/ffa068cb-bad4-4f19-8edd-4506de4d1db3) (kinds under the push section), [Zocdoc](https://mobbin.com/screens/9d0d4650-ff5c-496a-9b25-602f79329561) (a blocked device gets a line saying so) | chosen |
| One section per event, push and email rows inside | [Craft](https://mobbin.com/screens/9948aee5-fe4c-42c7-a97a-2fa0ad8a3dc2), [Satispay](https://mobbin.com/screens/39970997-a7e2-4de7-989d-32a583123895) | a phone that is not set up leaves a dead switch in every group |
| Event rows that open a sheet of channels | [Mindtrip](https://mobbin.com/screens/99016615-c7f8-40e5-9083-bf317f019afa), [Telegram](https://mobbin.com/screens/44ea437a-47ad-4b8d-adcd-e1ef0a998106) | too many taps for three kinds |
| Device settings kept apart from preferences | [Jira](https://mobbin.com/screens/00fa51d9-5d14-4ca8-bc16-c52ff9b27a7f) | same idea as our setup button |

No app used a grid of two switches per row. Outcome: Figma «Notifications» (185:104) and its states; the channel's setup step replaces its switches, and there is no master switch.
