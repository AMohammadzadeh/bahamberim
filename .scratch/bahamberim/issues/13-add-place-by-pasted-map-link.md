# 13: Add a place by pasting a map link

**What to build:** A person pastes a map link (from Neshan, Balad, Google Maps or similar) when adding a place. The app reads only the coordinates from the link, shows a small preview map with a pin, and lets the person name the place and confirm. Name and address are typed by the person, never copied from the map provider. Matches Figma screen 24.

**Blocked by:** 11: Search places on OpenStreetMap data

**Status:** done

- [x] Pasting a supported link shows a preview with the location and a "location read from the link" message
- [x] The person can edit the name and confirm; the place is saved with coordinates
- [x] An unsupported or broken link shows a clear message and offers the other ways to add a place
- [x] Short links that need to be opened to find the location are handled, or fail with a clear message
- [x] Nothing from the provider other than the coordinates is stored
- [x] Screen 24 matches the Figma design
- [ ] Tests cover coordinate reading from sample links of each supported provider (Google and OpenStreetMap shapes are real; the Neshan and Balad shapes are assumed, no real sample links were available)
- [ ] Open (not part of this ticket): whether Neshan's terms allow reading coordinates from its links; check before supporting Neshan links, ideally with Neshan's written answer

## Outcome

Paste a link: only coordinates are read; the name is typed. Tested on Google, OpenStreetMap and generic link shapes, and on short links with redirects between allowed map hosts only. Real Neshan and Balad link formats were **not verified** (no sample links). Still open: whether Neshan's terms allow reading coordinates from its links.
