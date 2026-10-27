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

const OLC_ALPHABET = "23456789CFGHJMPQRVWX";
const PLUS_CODE = /(?:^|[^23456789CFGHJMPQRVWX])([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})(?![23456789CFGHJMPQRVWX])/i;
const OLC_PAIR_SIZES = [20, 1, 0.05, 0.0025, 0.000125];

/**
 * Google links often hold a short Plus Code (like "Q99H+WMX") in the address text instead of
 * coordinates. The front digits it leaves out are borrowed from a nearby reference point
 * (the city Google centres its own page on), then the nearest matching cell is chosen.
 * The result is the middle of a ~14 m square.
 */
export function decodeShortPlusCode(code: string, ref: LatLng): LatLng | null {
  const [head, tail] = code.toUpperCase().split("+");
  const digits = head + tail;
  const missing = 8 - head.length;
  if (missing < 0 || missing % 2 !== 0 || ![...digits].every((c) => OLC_ALPHABET.includes(c))) return null;

  // the leading digit pairs of the reference position
  let refLat = ref.lat + 90;
  let refLng = ref.lng + 180;
  let latBase = 0;
  let lngBase = 0;
  for (let i = 0; i < missing / 2; i++) {
    const size = OLC_PAIR_SIZES[i];
    const dLat = Math.floor(refLat / size);
    const dLng = Math.floor(refLng / size);
    latBase += dLat * size;
    lngBase += dLng * size;
    refLat -= dLat * size;
    refLng -= dLng * size;
  }
  let lat = latBase;
  let lng = lngBase;
  let size = 0;
  for (let i = 0; i + 1 < digits.length; i += 2) {
    size = OLC_PAIR_SIZES[missing / 2 + i / 2];
    if (size === undefined) return null;
    lat += OLC_ALPHABET.indexOf(digits[i]) * size;
    lng += OLC_ALPHABET.indexOf(digits[i + 1]) * size;
  }
  let outLat = lat - 90 + size / 2;
  let outLng = lng - 180 + size / 2;

  // pick the neighbouring cell that is closest to the reference
  if (missing > 0) {
    const res = OLC_PAIR_SIZES[missing / 2 - 1];
    if (ref.lat + res / 2 < outLat) outLat -= res;
    else if (ref.lat - res / 2 > outLat) outLat += res;
    if (ref.lng + res / 2 < outLng) outLng -= res;
    else if (ref.lng - res / 2 > outLng) outLng += res;
  }
  return inRange(outLat, outLng) ? { lat: outLat, lng: outLng } : null;
}

/** The city-level point Google centres a place page on, from its preview-image address. */
function googlePageCenter(html: string): LatLng | null {
  const m = /staticmap\?center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i.exec(html);
  return m && inRange(Number(m[1]), Number(m[2])) ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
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
    if (!location && res.ok && /(^|\.)google\.[a-z.]+$/.test(url.hostname)) {
      const code = PLUS_CODE.exec(decodeURIComponent(url.pathname).replace(/\+/g, "+"));
      const center = code ? googlePageCenter((await res.text()).slice(0, MAX_PAGE_CHARS)) : null;
      const decoded = code && center ? decodeShortPlusCode(code[1], center) : null;
      if (decoded) return decoded;
      break;
    }
    if (!location) {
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
