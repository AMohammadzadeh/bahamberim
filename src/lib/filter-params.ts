import type { LatLng } from "./core/geo";
import type { PlaceFilters, PlaceStatus, Priority } from "./core/place-filters";

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export interface ParsedFilters {
  filters: PlaceFilters;
  /** the raw values that are in the address, to build links that keep them */
  query: Record<string, string>;
}

const PRIORITIES: Priority[] = ["low", "normal", "high"];
const STATUSES: (PlaceStatus | "all")[] = ["todo", "done", "all"];

/** Reads the list filters from the address (type, priority, status, near, km). Bad values are ignored. */
export function parseFilters(params: Params): ParsedFilters {
  const filters: PlaceFilters = {};
  const query: Record<string, string> = {};

  const type = first(params.type);
  if (type && /^[\w-]{1,64}$/.test(type)) {
    filters.typeId = type;
    query.type = type;
  }
  const priority = first(params.priority) as Priority | undefined;
  if (priority && PRIORITIES.includes(priority)) {
    filters.priority = priority;
    query.priority = priority;
  }
  const status = first(params.status) as PlaceStatus | "all" | undefined;
  if (status && STATUSES.includes(status) && status !== "todo") {
    filters.status = status;
    query.status = status;
  }
  const near = first(params.near);
  const km = Number(first(params.km));
  const m = near ? /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(near) : null;
  if (m && Number.isFinite(km) && km > 0 && km <= 500) {
    const point: LatLng = { lat: Number(m[1]), lng: Number(m[2]) };
    if (Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180) {
      filters.near = point;
      filters.maxKm = km;
      query.near = near!;
      query.km = String(km);
    }
  }
  return { filters, query };
}

/** A relative address with the given query values; empty values are left out. */
export function withQuery(path: string, query: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v) search.set(k, v);
  const s = search.toString();
  return s ? `${path}?${s}` : path;
}
