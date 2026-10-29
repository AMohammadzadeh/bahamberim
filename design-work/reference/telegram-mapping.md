# North-star candidate: Telegram

Proposed 2026-10-28. Owner rejected Airbnb Wishlists and Google Maps Saved as "too corporate/neutral" and
"too plain/boring". Owner named Telegram as an app whose feel they genuinely like.

## Why it fits the job, not only the taste
- Users of BahamBerim already live in Telegram every day: Persian, right-to-left and Persian digits are solved there in real use.
- Context is the same: people-first, between friends and couples. Lists are named after a person ("با سارا"), like chats.
- A Telegram bot is planned (spec story 39), so the two will be used side by side.
- Telegram's chat list is a dense, scannable list of rows: the same task as scanning places to pick one.

## Structural mapping (Telegram -> BahamBerim)
| Telegram | BahamBerim | Fixes audit row |
|---|---|---|
| Chat list of compact rows (~72px) with a divider, no cards | Place list as rows, not shadowed cards | 19, 21, 33 (density: 3 -> ~8 per screen) |
| Round avatar with letter/colour per chat | Place thumbnail: type glyph or photo, colour by TYPE not row index | 17, 18 |
| Meta on the opposite edge (time, badge) | Distance on the opposite edge, tabular digits | 3, 25 |
| Pinned chats at the top | High-priority places pinned at the top; "normal" shows nothing | 24, 26 |
| Chat folders as tabs at the top | Type filters as tabs | 28 |
| Floating action button (new message) | Add place button | 31 |
| Chat header: name, member count, avatar opens info | List header: list name, members, tap opens settings | 29 |
| Character lives in CONTENT (avatars, wallpapers, stickers), chrome stays quiet | Character from places, members and one accent; chrome neutral | 10-15 |

## What not to copy
- Chat bubbles, message input, and anything that makes it look like a messenger instead of a list of places.
- Telegram's blue as our accent: keep coral (matches the approved app icon), but use it only for primary actions and pinned priority.

## Screens to collect (owner's phone, Persian UI if possible)
1. Chat list with folders visible at the top and a few pinned chats.
2. A group's info / profile screen (members, shared media).
3. Search results inside the chat list.
4. An empty folder state.
5. Settings list screen (density and grouping reference).
Save as design-work/reference/telegram-*.png.
