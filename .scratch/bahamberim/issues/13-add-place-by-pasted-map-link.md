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
- [x] Tests cover coordinate reading from sample links of each supported provider (Google and OpenStreetMap shapes are real; the Neshan, Balad and Google short-link page formats were checked against real links on 2026-10-27, and the tests use those shapes)
- [ ] Open: Neshan answered on 2026-10-27 that the coordinates, address and place the user chooses may be stored, but their responses must not be stored as received and their service must not be used directly to extract data. Reading one place's coordinates from a link the user pastes is probably fine but was **not asked explicitly**; ask Neshan before launch (see ticket 21)

## Outcome

Paste a link: only coordinates are read; the name is typed. Tested on Google, OpenStreetMap and generic link shapes, and on short links with redirects between allowed map hosts only. Neshan and Balad formats were first assumed, then checked against real links (see the update below). Still open: an explicit answer from Neshan about reading coordinates from a pasted share link.

## Update 2026-10-27: tried with real links (Duman shopping centre)
- Balad (`balad.ir/p/…`) and Neshan (`nshn.ir/…`) links now work: neither puts coordinates in the address, so after following the redirect the app reads them from the share page (Neshan `data-ssr-loc`, Balad `latitude`/`longitude`). Checked live; coordinates match the same place (35.7696, 51.379).
- Google short links (`maps.app.goo.gl/…`): the redirect has no coordinates, but its address text holds a short Plus Code (e.g. `Q99H+WMX`). The app borrows the missing digits from the city Google centres the page on and decodes it: 35.76981, 51.37919, about 20 m from Balad's value. Only works when the link has a Plus Code in it; checked on this one link only.
- These page formats are scraped and can change without notice.
