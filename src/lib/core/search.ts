import { DomainError } from "./errors";
import { type LatLng, distanceKm } from "./geo";

export type SuggestedKind = "restaurant" | "cafe" | "sight" | null;

export interface PlaceResult {
  name: string;
  /** street and area, short */
  address: string | null;
  city: string | null;
  lat: number;
  lng: number;
  suggestedKind: SuggestedKind;
  distanceKm: number | null;
}

export interface SearchOptions {
  near?: LatLng;
  limit?: number;
}

/**
 * Where place lookups come from. The rest of the app only knows this interface, so the
 * provider (our own OpenStreetMap service today) can be replaced without touching anything else.
 */
export interface PlaceSearch {
  search(query: string, options?: SearchOptions): Promise<PlaceResult[]>;
  /** A short description of what is at a point (street and area), for the pin screen. */
  reverse(point: LatLng): Promise<{ label: string; city: string | null } | null>;
}

function kindFromOsm(key: string | undefined, value: string | undefined): SuggestedKind {
  if (!key || !value) return null;
  if (key === "amenity") {
    if (["restaurant", "fast_food", "food_court", "bbq", "pub", "bar"].includes(value)) return "restaurant";
    if (["cafe", "ice_cream"].includes(value)) return "cafe";
  }
  if (key === "tourism" || key === "historic" || (key === "leisure" && value === "park")) return "sight";
  return null;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

/**
 * OpenStreetMap often files a place under an administrative district ("بخش …", "دهستان …")
 * instead of the city. Prefer something a person would call the city.
 */
export function pickCity(p: { city?: string; county?: string; state?: string }): string | null {
  const strip = (v: string | undefined, prefix: string) => {
    if (!v) return null;
    const rest = v.startsWith(`${prefix} `) ? v.slice(prefix.length + 1).trim() : v;
    return rest || null;
  };
  const district = /^(بخش|دهستان)\s/;
  if (p.city && !district.test(p.city)) return p.city;
  return strip(p.county, "شهرستان") ?? strip(p.state, "استان") ?? p.city ?? null;
}

/** Talks to a Photon server (https://github.com/komoot/photon) built from OpenStreetMap data. */
export function createPhotonSearch(baseUrl: string, fetcher: typeof fetch = fetch): PlaceSearch {
  return {
    async search(query, options = {}) {
      const q = query.trim();
      if (q.length < 2) return [];
      const params = new URLSearchParams({ q, limit: String(options.limit ?? 8) });
      if (options.near) {
        params.set("lat", String(options.near.lat));
        params.set("lon", String(options.near.lng));
      }
      let json: { features?: PhotonFeature[] };
      try {
        const res = await fetcher(`${baseUrl.replace(/\/$/, "")}/api?${params}`, {
          signal: AbortSignal.timeout(6000),
          headers: { "User-Agent": "BahamBerim/0.1" },
        });
        if (!res.ok) throw new Error(`status ${res.status}`);
        json = await res.json();
      } catch {
        throw new DomainError("unavailable", "جستجو الان در دسترس نیست. می‌تونی لینک نقشه بچسبونی یا روی نقشه پین بزنی");
      }
      const results: PlaceResult[] = [];
      for (const f of json.features ?? []) {
        const p = f.properties ?? {};
        const c = f.geometry?.coordinates;
        if (!p.name || !c) continue;
        const [lng, lat] = c;
        const street = [p.street, p.housenumber].filter(Boolean).join(" ");
        const address = [street, p.district].filter(Boolean).join("، ") || null;
        results.push({
          name: p.name,
          address,
          city: pickCity(p),
          lat,
          lng,
          suggestedKind: kindFromOsm(p.osm_key, p.osm_value),
          distanceKm: options.near ? distanceKm(options.near, { lat, lng }) : null,
        });
      }
      return results;
    },
    async reverse(point) {
      try {
        const params = new URLSearchParams({ lat: String(point.lat), lon: String(point.lng) });
        const res = await fetcher(`${baseUrl.replace(/\/$/, "")}/reverse?${params}`, {
          signal: AbortSignal.timeout(5000),
          headers: { "User-Agent": "BahamBerim/0.1" },
        });
        if (!res.ok) return null;
        const json: { features?: PhotonFeature[] } = await res.json();
        const p = json.features?.[0]?.properties;
        if (!p) return null;
        const street = [p.street, p.housenumber].filter(Boolean).join(" ");
        const label = [p.name ?? street, p.district].filter(Boolean).join("، ");
        return label ? { label, city: pickCity(p) } : null;
      } catch {
        return null;
      }
    },
  };
}

/** A fixed list of places, for tests and for working without any search service. */
export function createFakeSearch(entries: Omit<PlaceResult, "distanceKm">[]): PlaceSearch {
  return {
    async search(query, options = {}) {
      const q = query.trim();
      if (q.length < 2) return [];
      return entries
        .filter((e) => e.name.includes(q))
        .map((e) => ({
          ...e,
          distanceKm: options.near ? distanceKm(options.near, { lat: e.lat, lng: e.lng }) : null,
        }))
        .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
        .slice(0, options.limit ?? 8);
    },
    async reverse(point) {
      const nearest = entries
        .map((e) => ({ e, d: distanceKm(point, { lat: e.lat, lng: e.lng }) }))
        .sort((a, b) => a.d - b.d)[0];
      return nearest && nearest.d < 1 ? { label: nearest.e.address ?? nearest.e.name, city: nearest.e.city } : null;
    },
  };
}
