import { z } from "zod";
import type { LatLng } from "./geo";

const FEATURE_ID = /^0x[\da-f]{1,16}:0x[\da-f]{1,16}$/i;
const GOOGLE_HOST = /(^|\.)google\.(com|ir)$/i;

type GooglePlaceRequest =
  | { kind: "none" }
  | { kind: "unsupported" }
  | { kind: "destination"; point: LatLng }
  | { kind: "lookup"; target: "place" | "destination"; url: string; readCoordinates: (body: string) => LatLng | null };

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);
const destinationPoint = z.object({ lat: latitude, lng: longitude });

// Google's anonymous place response is positional. Read the selected record at [6],
// not the viewport at [4], and validate only the fields this adapter understands.
const selectedPlace = z.array(z.unknown())
  .transform((response) => response[6])
  .pipe(z.array(z.unknown()))
  .transform((place) => ({ id: place[10], coordinates: place[9] }))
  .pipe(z.object({
    id: z.string().regex(FEATURE_ID),
    coordinates: z.tuple([
      z.unknown(), z.unknown(),
      latitude, longitude,
    ]).rest(z.unknown()),
  }));

/** Recognize only the two fixed64 fields of Google's common ChIJ place IDs. */
function featureIdFromPlaceId(id: string): string | null {
  if (!/^ChIJ[A-Za-z0-9_-]{23}$/.test(id)) return null;
  const bytes = Uint8Array.from(atob(id.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  if (bytes.length !== 20 || bytes[0] !== 10 || bytes[1] !== 18 || bytes[2] !== 9 || bytes[11] !== 17) return null;
  const view = new DataView(bytes.buffer);
  return `0x${view.getBigUint64(3, true).toString(16)}:0x${view.getBigUint64(12, true).toString(16)}`;
}

/** Bind each lookup to its identity; unsupported IDs must never become viewport pins. */
export function googlePlaceRequest(url: URL): GooglePlaceRequest {
  if (!GOOGLE_HOST.test(url.hostname)) return { kind: "none" };
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return { kind: "unsupported" };
  }
  const directions = /^\/maps\/dir(?:\/|$)/i.test(path)
    || ["origin", "destination", "destination_place_id", "saddr", "daddr"].some((key) => url.searchParams.has(key));
  const destinationId = url.searchParams.get("destination_place_id");
  if (directions && destinationId === null) {
    // Route data can contain origin and waypoint IDs/pins. Only an explicitly
    // supplied destination is safe to import without resolving a destination ID.
    const destination = url.searchParams.get("destination") ?? url.searchParams.get("daddr") ?? "";
    const pair = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(destination.trim());
    if (!pair) return { kind: "unsupported" };
    const point = destinationPoint.safeParse({ lat: Number(pair[1]), lng: Number(pair[2]) });
    return point.success ? { kind: "destination", point: point.data } : { kind: "unsupported" };
  }
  const query = url.searchParams.get("q") ?? "";
  const id = directions ? destinationId : /!1s([^!/]+)/.exec(path)?.[1]
    ?? url.searchParams.get("ftid")
    ?? url.searchParams.get("query_place_id")
    ?? (query.startsWith("place_id:") ? query.slice("place_id:".length) : null);
  const cidText = directions ? null : url.searchParams.get("cid") ?? url.searchParams.get("ludocid");
  if (id === null && cidText === null) return { kind: "none" };

  let featureId: string;
  let matches: (actual: string) => boolean;
  if (id !== null) {
    const decoded = FEATURE_ID.test(id) ? id.toLowerCase() : featureIdFromPlaceId(id);
    if (!decoded) return { kind: "unsupported" };
    featureId = decoded;
    matches = (actual) => actual.toLowerCase() === featureId;
  } else {
    if (!cidText || !/^\d{1,20}$/.test(cidText)) return { kind: "unsupported" };
    const cid = BigInt(cidText);
    if (cid === BigInt(0) || cid > BigInt("0xffffffffffffffff")) return { kind: "unsupported" };
    featureId = `0x0:0x${cid.toString(16)}`;
    matches = (actual) => BigInt(actual.split(":")[1]) === cid;
  }

  const request = new URL("https://www.google.com/maps/preview/place");
  request.search = new URLSearchParams({ authuser: "0", hl: "en", pb: `!1m1!1s${featureId}` }).toString();
  return {
    kind: "lookup",
    target: directions ? "destination" : "place",
    url: request.toString(),
    readCoordinates(body) {
      let json: unknown;
      try {
        json = JSON.parse(body.replace(/^\)\]\}'\s*/, ""));
      } catch {
        return null;
      }
      const result = selectedPlace.safeParse(json);
      if (!result.success || !matches(result.data.id)) return null;
      return { lat: result.data.coordinates[2], lng: result.data.coordinates[3] };
    },
  };
}
