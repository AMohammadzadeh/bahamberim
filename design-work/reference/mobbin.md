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

- No Persian or right-to-left app came up (a search for Snapp returned Lyft, Gojek, Careem, Grab, Waymo and Uber). So type sizes and font choice for Persian cannot be taken from Mobbin; they were decided by our own comparison (font criteria test `design-work/mockups/fonts-test.png`; sizes kept as in DESIGN.md).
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

Common pattern (my reading): the top half is a picture of what the app does, usually the app's own UI; then a headline of one line or two, one short sentence, one main button at the bottom and a sign-in link. None of them uses a numbered list of steps (our current screen does). Outcome: the Welcome screen became a full-screen illustration with text on a fade (`mockups/welcome-on-picture.png`, option ن).
