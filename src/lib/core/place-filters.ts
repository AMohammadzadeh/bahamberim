import { type LatLng, distanceKm } from "./geo";

export type Priority = "low" | "normal" | "high";
export type PlaceStatus = "todo" | "done";

export const PRIORITY_WEIGHT: Record<Priority, number> = { high: 3, normal: 2, low: 1 };

export interface PlaceFilters {
  /** a type id, or "none" for places without a type */
  typeId?: string;
  priority?: Priority;
  /** defaults to "todo" */
  status?: PlaceStatus | "all";
  near?: LatLng;
  maxKm?: number;
}

export interface FilterablePlace {
  typeId: string | null;
  priority: Priority;
  status: PlaceStatus;
  lat: number | null;
  lng: number | null;
}

/**
 * The filtering rules, kept free of the database so the server (lists, "pick one") and the
 * filter sheet in the browser (which shows how many places match) always agree.
 */
export function applyFilters<T extends FilterablePlace>(places: T[], filters: PlaceFilters): (T & { distanceKm: number | null })[] {
  const status = filters.status ?? "todo";
  const result: (T & { distanceKm: number | null })[] = [];
  for (const p of places) {
    if (status !== "all" && p.status !== status) continue;
    if (filters.typeId === "none") {
      if (p.typeId !== null) continue;
    } else if (filters.typeId && p.typeId !== filters.typeId) continue;
    if (filters.priority && p.priority !== filters.priority) continue;
    const dist = filters.near && p.lat != null && p.lng != null ? distanceKm(filters.near, { lat: p.lat, lng: p.lng }) : null;
    if (filters.maxKm != null && filters.near && (dist == null || dist > filters.maxKm)) continue;
    result.push({ ...p, distanceKm: dist });
  }
  return result;
}
