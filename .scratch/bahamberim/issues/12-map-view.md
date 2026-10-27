# 12: Map view

**What to build:** The home screen's "map" tab shows a list's places as pins on a map. Tapping a pin opens a bottom sheet with the place, a button to open it in the phone's navigation app (the product gives no directions itself), and "we went". The map is drawn with MapLibre from tiles we host ourselves from OpenStreetMap data; no raster tiles are cached from any third party. The required "© OpenStreetMap" credit is always visible. Matches Figma screen 3.

**Blocked by:** 11: Search places on OpenStreetMap data

**Status:** done (own tiles not run)

- [x] The map shows a pin for every place with coordinates in the current list, filtered the same way as the list view
- [x] Tapping a pin opens the sheet with the place's name, type, priority and the two buttons
- [x] "Open in navigation app" opens the place's location in a navigation app on the phone
- [x] "We went" from the sheet leads into the visit flow from ticket 06
- [x] The "© OpenStreetMap" credit is visible on the map
- [ ] Tiles come from our own hosting, documented how to build and run (steps are in `docs/self-hosting.md`; **not run**; the app uses the public OpenStreetMap tile server until then)
- [x] Places without coordinates are listed but not on the map, with a way to add a location later
- [x] Screen 3 matches the Figma design
- [ ] Open (not part of this ticket): the production server; the map tab with filters applied was not drawn in Figma and follows the list's filter behavior

## Outcome

MapLibre map with a pin per place, tap for a card, "open in navigation app" chooser (phone map app via geo:, Google Maps, OpenStreetMap), attribution always visible. Tiles come from `NEXT_PUBLIC_TILE_URL`, default the public OpenStreetMap server; the own tile server in `docs/self-hosting.md` **was not run**. The map tab with filters applied follows the list's filters (it was not drawn in Figma).
