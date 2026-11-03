import { type PlaceSearch, createFakeSearch, createNeshanSearch, createPhotonSearch, SEARCH_UNAVAILABLE_MESSAGE } from "./core/search";
import { FIXTURE_PLACES } from "./search-fixtures";
import { DomainError } from "./core/errors";

const unavailable: PlaceSearch = {
  async search(query) {
    if (query.trim().length < 2) return [];
    throw new DomainError("unavailable", SEARCH_UNAVAILABLE_MESSAGE);
  },
  async reverse() {
    return null;
  },
};

/**
 * The place-search service the app uses. PLACE_SEARCH_URL points at a Photon server built from
 * the OpenStreetMap extract of Iran (see the README). Only development/test may default to the
 * public demo. Other environments fail closed without a configured provider.
 * PLACE_SEARCH_URL=fake requires development/test or DEV_PAGES=1 plus MAIL_MODE=mock.
 * Without a Photon URL, NESHAN_API_KEY enables address lookup on the pin screen. Place search uses
 * NESHAN_SEARCH_API_KEY (falling back to NESHAN_API_KEY) and requires NESHAN_SEARCH=1.
 */
export function getPlaceSearch(): PlaceSearch {
  const url = process.env.PLACE_SEARCH_URL?.trim();
  const allowDemo = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  if (url === "fake") {
    const offlineTest = process.env.DEV_PAGES === "1" && process.env.MAIL_MODE === "mock";
    return allowDemo || offlineTest ? createFakeSearch(FIXTURE_PLACES) : unavailable;
  }
  if (url && !allowDemo) {
    try {
      const endpoint = new URL(url);
      if (!["http:", "https:"].includes(endpoint.protocol) || /(^|\.)komoot\.io$/.test(endpoint.hostname.replace(/\.$/, ""))) {
        return unavailable;
      }
    } catch {
      return unavailable;
    }
  }
  const fallback = url || allowDemo ? createPhotonSearch(url || "https://photon.komoot.io") : unavailable;
  if (url) return fallback;
  const reverseKey = process.env.NESHAN_API_KEY?.trim();
  const searchKey = process.env.NESHAN_SEARCH_API_KEY?.trim() || reverseKey;
  return {
    search: process.env.NESHAN_SEARCH === "1" && searchKey
      ? createNeshanSearch(searchKey).search : fallback.search,
    reverse: reverseKey ? createNeshanSearch(reverseKey).reverse : fallback.reverse,
  };
}
