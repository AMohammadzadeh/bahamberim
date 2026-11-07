import type { LatLng } from "./geo";
import { DomainError } from "./errors";
import { googlePlaceRequest } from "./google-map-place";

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

const GOOGLE_PIN = new RegExp(String.raw`!3d${NUM}!4d${NUM}`);

const PATTERNS: RegExp[] = [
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

function coordinatesFromMatch(match: RegExpExecArray | null): LatLng | null {
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return inRange(lat, lng) ? { lat, lng } : null;
}

function decodeMapText(raw: string): string {
  try {
    return decodeURIComponent(raw.trim());
  } catch {
    return raw.trim();
  }
}

/** Reads coordinates from the text of a link, or null when there are none. */
export function extractCoordinates(raw: string): LatLng | null {
  const text = decodeMapText(raw);
  const pin = GOOGLE_PIN.exec(text);
  if (pin) return coordinatesFromMatch(pin);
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
const MAX_PAGE_BYTES = 2_000_000;

function mapUnavailable() {
  return new DomainError("unavailable", "نتونستیم لینک رو باز کنیم. دوباره امتحان کن یا مکان رو روی نقشه انتخاب کن");
}

/** Bound provider bodies while reading, including responses without Content-Length. */
async function readMapPage(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) return text + decoder.decode();
      bytes += chunk.value.byteLength;
      if (bytes > MAX_PAGE_BYTES) {
        await reader.cancel();
        throw mapUnavailable();
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } catch {
    throw mapUnavailable();
  } finally {
    reader.releaseLock();
  }
}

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
    const googlePlace = googlePlaceRequest(url);
    if (googlePlace.kind === "unsupported") break;
    if (googlePlace.kind === "destination") return googlePlace.point;
    // An identified place can have a viewport far from its pin. Resolve the place
    // unless the URL carries explicit pin data; never import that viewport.
    const found = googlePlace.kind === "none" ? extractCoordinates(url.toString())
      : googlePlace.target === "place" ? coordinatesFromMatch(GOOGLE_PIN.exec(decodeMapText(url.toString()))) : null;
    if (found) return found;
    let res: Response;
    try {
      res = await fetcher(googlePlace.kind === "lookup" ? googlePlace.url : url.toString(), { redirect: "manual", signal: AbortSignal.timeout(6000) });
    } catch {
      throw mapUnavailable();
    }
    if (res.status === 429 || res.status >= 500) throw mapUnavailable();
    if (googlePlace.kind === "lookup") {
      if (!res.ok) {
        throw mapUnavailable();
      }
      const point = googlePlace.readCoordinates(await readMapPage(res));
      if (point) return point;
      break;
    }
    const location = res.headers.get("location");
    if (!location) {
      // A Google preview can show the visitor's default viewport, not the place.
      // Never use that center to recover a short Plus Code's missing locality.
      if (res.ok && PAGE_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) {
        const fromPage = extractCoordinatesFromPage(await readMapPage(res));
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
    if (!["https:", "http:"].includes(next.protocol) || !isAllowedMapHost(next.hostname)) break;
    url = next;
  }
  throw new DomainError("invalid", "مکانی توی این لینک پیدا نشد. می‌تونی مکان رو روی نقشه انتخاب کنی");
}
