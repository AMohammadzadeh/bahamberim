import type { LatLng } from "./geo";
import { DomainError } from "./errors";

/**
 * Map links we accept. Only the coordinates are read from a link; the name and address are
 * typed by the person and nothing else from the provider is kept. Hosts are listed so that
 * following a short link can never be used to make the server call arbitrary addresses.
 */
const ALLOWED_HOST_SUFFIXES = [
  "google.com",
  "goo.gl",
  "g.co",
  "google.ir",
  "neshan.org",
  "nshn.ir",
  "balad.ir",
  "map.ir",
  "openstreetmap.org",
  "osm.org",
  "waze.com",
  "apple.com",
];

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

const PATTERNS: RegExp[] = [
  // Google place pin inside the data parameter
  new RegExp(String.raw`!3d${NUM}!4d${NUM}`),
  // @lat,lng
  new RegExp(String.raw`@${NUM},${NUM}`),
  // OpenStreetMap
  new RegExp(String.raw`#map=\d+/${NUM}/${NUM}`),
  new RegExp(String.raw`[?&]mlat=${NUM}&mlon=${NUM}`),
  // common "lat,lng" query values
  new RegExp(
    String.raw`[?&](?:q|ll|query|center|destination|daddr|saddr|loc|location|coord|coords|sll)=${NUM}(?:,|%2C|\+|%20)\s*${NUM}`,
    "i",
  ),
  // geo: URIs
  new RegExp(String.raw`^geo:${NUM},${NUM}`, "i"),
];

function inRange(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** Reads coordinates from the text of a link, or null when there are none. */
export function extractCoordinates(raw: string): LatLng | null {
  let text = raw.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // keep the raw text when it is not valid percent-encoding
  }
  for (const re of PATTERNS) {
    const m = re.exec(text);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (inRange(lat, lng)) return { lat, lng };
    }
  }
  // separate lat= and lng= parameters
  const lat = /[?&](?:lat|latitude)=(-?\d+(?:\.\d+)?)/i.exec(text);
  const lng = /[?&](?:lng|lon|long|longitude)=(-?\d+(?:\.\d+)?)/i.exec(text);
  if (lat && lng && inRange(Number(lat[1]), Number(lng[1]))) {
    return { lat: Number(lat[1]), lng: Number(lng[1]) };
  }
  // a bare ".../35.70,51.40" path segment
  const seg = new RegExp(String.raw`/${NUM},${NUM}(?:[/?#]|$)`).exec(text);
  if (seg && inRange(Number(seg[1]), Number(seg[2]))) return { lat: Number(seg[1]), lng: Number(seg[2]) };
  return null;
}

export function isAllowedMapHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
}

/**
 * Neshan and Balad share pages carry the place's coordinates in the page itself rather than in
 * the address: Neshan as data-ssr-loc="lng,lat", Balad as "latitude":..,"longitude":.. in its data.
 */
export function extractCoordinatesFromPage(html: string): LatLng | null {
  const neshan = new RegExp(String.raw`data-ssr-loc="${NUM},${NUM}"`).exec(html);
  if (neshan && inRange(Number(neshan[2]), Number(neshan[1]))) return { lat: Number(neshan[2]), lng: Number(neshan[1]) };
  const lat = /"latitude":\s*(-?\d+(?:\.\d+)?)/.exec(html);
  const lng = /"longitude":\s*(-?\d+(?:\.\d+)?)/.exec(html);
  if (lat && lng && inRange(Number(lat[1]), Number(lng[1]))) return { lat: Number(lat[1]), lng: Number(lng[1]) };
  return null;
}

const PAGE_HOSTS = ["neshan.org", "balad.ir"];
const MAX_PAGE_CHARS = 2_000_000;

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

const MAX_HOPS = 5;

/**
 * Finds the coordinates behind a pasted map link, following short-link redirects when needed
 * (only between allowed map hosts). Throws a DomainError with a message for the person.
 */
export async function resolveMapLink(input: string, fetcher: Fetcher = fetch): Promise<LatLng> {
  const raw = input.trim();
  const direct = /^geo:/i.test(raw) ? extractCoordinates(raw) : null;
  if (direct) return direct;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new DomainError("invalid", "این یه لینک درست نیست");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new DomainError("invalid", "این یه لینک درست نیست");
  }
  if (!isAllowedMapHost(url.hostname)) {
    throw new DomainError("invalid", "این لینک از یه نقشه‌ی پشتیبانی‌شده نیست (نشان، بلد، گوگل مپ، OpenStreetMap)");
  }

  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const found = extractCoordinates(url.toString());
    if (found) return found;
    let res: Response;
    try {
      res = await fetcher(url.toString(), { redirect: "manual", signal: AbortSignal.timeout(6000) });
    } catch {
      throw new DomainError("unavailable", "نتونستیم لینک رو باز کنیم. دوباره امتحان کن یا مکان رو روی نقشه انتخاب کن");
    }
    const location = res.headers.get("location");
    if (!location) {
      // A Google preview can show the visitor's default viewport, not the place.
      // Never use that center to recover a short Plus Code's missing locality.
      if (res.ok && PAGE_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) {
        const fromPage = extractCoordinatesFromPage((await res.text()).slice(0, MAX_PAGE_CHARS));
        if (fromPage) return fromPage;
      }
      break;
    }
    let next: URL;
    try {
      next = new URL(location, url);
    } catch {
      break;
    }
    if (!isAllowedMapHost(next.hostname)) break;
    url = next;
  }
  throw new DomainError("invalid", "مکانی توی این لینک پیدا نشد. می‌تونی مکان رو روی نقشه انتخاب کنی");
}
