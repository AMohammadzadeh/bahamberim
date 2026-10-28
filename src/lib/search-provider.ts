import { type PlaceSearch, createFakeSearch, createNeshanSearch, createPhotonSearch } from "./core/search";
import { FIXTURE_PLACES } from "./search-fixtures";

/**
 * The place-search service the app uses. PLACE_SEARCH_URL points at a Photon server built from
 * the OpenStreetMap extract of Iran (see the README). Without it, the public demo server is used,
 * which is fine for trying the app but not for real use (it has no Iran-specific tuning and
 * a fair-use limit). PLACE_SEARCH_URL=fake uses a built-in list of a few places, for tests.
 * With NESHAN_API_KEY set, Neshan answers the address lookup on the pin screen. Place search stays on
 * Photon until NESHAN_SEARCH=1 says Neshan's Search service has been activated for that key.
 */
export function getPlaceSearch(): PlaceSearch {
  const url = process.env.PLACE_SEARCH_URL;
  if (url === "fake") return createFakeSearch(FIXTURE_PLACES);
  const photon = createPhotonSearch(url ?? "https://photon.komoot.io");
  const key = process.env.NESHAN_API_KEY;
  if (!key || url) return photon;
  const neshan = createNeshanSearch(key);
  return process.env.NESHAN_SEARCH === "1" ? neshan : { search: photon.search, reverse: neshan.reverse };
}
