import { type PlaceSearch, createFakeSearch, createNeshanSearch, createPhotonSearch } from "./core/search";
import { FIXTURE_PLACES } from "./search-fixtures";
import { DomainError } from "./core/errors";

const unavailable: PlaceSearch = {
  async search(query) {
    if (query.trim().length < 2) return [];
    throw new DomainError("unavailable", "جست‌وجو الان در دسترس نیست. می‌تونی لینک نقشه بچسبونی یا روی نقشه پین بزنی.");
  },
  async reverse() {
    return null;
  },
};

/**
 * The place-search service the app uses. PLACE_SEARCH_URL points at a Photon server built from
 * the OpenStreetMap extract of Iran (see the README). Only development/test may default to the
 * public demo. Other environments fail closed without a configured provider.
 * PLACE_SEARCH_URL=fake uses a built-in list of a few places, for isolated tests.
 * Without a Photon URL, NESHAN_API_KEY enables address lookup on the pin screen. Place search also
 * requires NESHAN_SEARCH=1 to indicate that Neshan Search has been activated for that key.
 */
export function getPlaceSearch(): PlaceSearch {
  const url = process.env.PLACE_SEARCH_URL?.trim();
  if (url === "fake") return createFakeSearch(FIXTURE_PLACES);
  const allowDemo = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  if (url && !allowDemo) {
    try {
      const endpoint = new URL(url);
      if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.hostname.replace(/\.$/, "") === "photon.komoot.io") {
        return unavailable;
      }
    } catch {
      return unavailable;
    }
  }
  const photon = url || allowDemo ? createPhotonSearch(url || "https://photon.komoot.io") : unavailable;
  const key = process.env.NESHAN_API_KEY?.trim();
  if (!key || url) return photon;
  const neshan = createNeshanSearch(key);
  return process.env.NESHAN_SEARCH === "1" ? neshan : { search: photon.search, reverse: neshan.reverse };
}
