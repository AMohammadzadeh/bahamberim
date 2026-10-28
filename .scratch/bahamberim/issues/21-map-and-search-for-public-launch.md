# 21: Choose and set up place search and map tiles for the public launch

**What to build:** Place search and map pictures that can carry real traffic and load reliably for people in Iran. Today both come from free public servers (tile.openstreetmap.org, and the Photon demo server photon.komoot.io), whose own policies say heavy use can be throttled or blocked without notice. One of these is chosen and set up: (1) our own servers with OpenStreetMap data (Photon with the Iran file, and a tile service; the steps are in the self-hosting document and have not been run), (2) a paid provider built on OpenStreetMap, or (3) Neshan's own search and map service. Neshan replied on 2026-10-27 that coordinates, addresses and places chosen by users can be stored, but their responses must not be stored as received and their service must not be used directly to extract data.

**Blocked by:** 17: Deploy (for option 1, a server to run on); the owner's decision; for option 3, Neshan's answers on terms, price and use of their tiles in our map component

**Status:** ready-for-agent

- [ ] The owner has chosen the option, knowing its monthly cost and what it depends on
- [ ] Neshan has answered: may we read coordinates from a pasted share link, may we use your search and tiles with an API key, and under what terms and price
- [ ] The chosen search and tile service run, and the app uses them in production with the required map credit shown
- [ ] Loading from inside Iran is checked by someone there (speed, and not blocked)
- [ ] A failure of the service does not break adding a place: the pasted link and the dropped pin still work
- [ ] The app stores only the place the person chose (name, city, address, coordinates), never raw provider responses

## Findings from Neshan's public developer site (read 2026-10-27)

- Neshan's base data is OpenStreetMap-based. Pay-as-you-go, with a free test credit of 200,000 Toman for 3 months. All services work in all Iranian cities.
- **Map:** an official MapLibre SDK (`@neshan-maps-platform/maplibre-sdk`, MapLibre GL JS bundled; Persian right-to-left labels built in; styles light, dark, monochrome, pastel). It needs a web API key. The Neshan logo and copyright text may be moved but not removed or hidden. List price 24,000 Toman per 1,000 web map loads, tiles 600 Toman per 1,000 tiles (it is not stated which of the two applies to the MapLibre SDK; ask).
- **Search:** Search API v3 (`GET https://api.neshan.org/v3/search`, `Api-Key` header, `q` = JSON with `term` and a required `center` point; up to 30 results sorted by distance; each has title, address, region, neighbourhood, type, location, poiHash). **Must be activated by a support ticket.** List price 40,000 Toman per 1,000 requests.
- **Terms (https://platform.neshan.org/tos/):** forbids removing copyright or logos (4-1-2), copying or extracting service data (4-1-6), crawling or scraping with bots or any automatic access (4-1-8), bulk fetching (4-1-9) and improper caching or storing (4-1-18). It also says Neshan may suspend a service at any time without notice (8-1). Our reading of Neshan share pages for coordinates (ticket 13) is an automatic request to their site, so it likely falls under 4-1-8; get written permission or stop doing it for Neshan and Balad links.
- The owner's developer panel had no API key yet (checked 2026-10-27).
- Neshan documents these app links: `https://nshn.ir/?lat=..&lng=..` (Android and web) and `neshan://?ll=lat,lng` (iOS). The app's "open in a map app" sheet currently uses a generic `geo:` link only.

## Outcome (2026-10-27): Neshan map and address lookup built, switchable

- `NEXT_PUBLIC_MAP_PROVIDER=neshan` + `NEXT_PUBLIC_NESHAN_MAP_KEY` (build time) draws Neshan's map through their MapLibre SDK
  (`@neshan-maps-platform/maplibre-sdk`, loaded only when selected). Unset = OpenStreetMap, as before.
- `NESHAN_API_KEY` (server only) makes `getPlaceSearch()` use Neshan search v3 + reverse v5 (`createNeshanSearch`, unit-tested with a fake fetch).
- Keys created in the owner's Neshan panel: `bahamberim-map` (web map: maplibre map/POI/traffic tiles, no domain limit yet) and
  `bahamberim-search` (services: reverse geocoding only). They live in the git-ignored `.env.local`.
- Checked in a real browser (390px wide, production build, real map key): style, sprite, tiles and Persian font files load, no errors,
  the map draws, logo and attribution show, and the pin screen's address came back from Neshan's reverse lookup.
- Still open: **search** is not in the panel's service list, so it needs a support ticket (not sent); until then place search
  still uses Photon unless PLACE_SEARCH_URL is set. Not tried on a real phone from inside Iran. Add the production domain
  (baham-berim.ir) to the web key before launch, and set both variables on the server (map vars at build time).
  Neshan results give no cuisine/kind, so the suggested place type is empty for them.
