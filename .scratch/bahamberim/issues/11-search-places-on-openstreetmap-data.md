# 11: Search places on OpenStreetMap data

**What to build:** Adding a place can start with a search. A person types a name (Persian), sees matching places with address and distance from a rough location, picks one, and the place gets its name, address and coordinates. If nothing matches, the "no results" screen offers the other ways to add a place (Figma 21). The search runs on our own service built from the free OpenStreetMap extract of Iran (Geofabrik, about 220 MB, updated daily), not on a third-party paid service. It sits behind one swappable interface so another provider (for example Neshan, if it later allows storing places) can replace it without touching the rest of the app. Distance filtering from ticket 07 becomes available here.

Background: a test with five of the owner's real places found three in OpenStreetMap and two not, so the other ways to add a place are required, not optional. Neshan's technical appendix forbids storing its data, so Neshan is not used until it confirms in writing that saving user-chosen places is allowed.

**Blocked by:** 05: Add a place by hand, view it, edit it, delete it

**Status:** done (own server not run)

- [x] Typing a Persian place name returns matching places, nearest first when a location is known
- [x] Choosing a result fills name, address and coordinates on the new place
- [x] No results shows the "no results" screen with the other ways to add a place
- [ ] The search service can be started locally from the Iran extract with documented steps (steps are in `docs/self-hosting.md`; **not run**)
- [x] The place lookup is behind one interface; the rest of the app does not know which service answers
- [x] The distance filter on the list works for places that have coordinates
- [x] Screen 21 matches the Figma design
- [x] Tests cover the lookup interface with a fake provider, and a sample set of real Persian names
- [ ] Open (not part of this ticket): the server that will run this service in production

## Outcome

The place search interface, a Photon provider (tested against fake responses and tried live against the public Photon demo server) and a built-in fake source for tests. The own-server setup is described in `docs/self-hosting.md` but **was not run**; until then the app uses the public demo server.
