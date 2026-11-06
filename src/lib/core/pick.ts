import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { PRIORITY_WEIGHT, type PlaceCard, type PlaceFilters, listPlaces } from "./places";

/**
 * Picks one place at random; higher priority is more likely (high 3, normal 2, low 1).
 * `excludeId` is the one just shown, so "another one" never repeats it unless it is the only choice.
 */
export function pickOne<T extends { id: string; priority: "low" | "normal" | "high" }>(
  candidates: T[],
  options: { excludeId?: string; random?: () => number } = {},
): T | null {
  const random = options.random ?? Math.random;
  let pool = candidates;
  if (options.excludeId && candidates.length > 1) {
    pool = candidates.filter((c) => c.id !== options.excludeId);
  }
  if (pool.length === 0) return null;
  const total = pool.reduce((sum, c) => sum + PRIORITY_WEIGHT[c.priority], 0);
  let roll = random() * total;
  for (const c of pool) {
    roll -= PRIORITY_WEIGHT[c.priority];
    if (roll < 0) return c;
  }
  return pool[pool.length - 1];
}

/** Picks from the places that match the filters and are still to do. */
export async function pickForList(
  db: Db,
  actorId: string,
  listId: string,
  filters: Omit<PlaceFilters, "status"> = {},
  options: { excludeId?: string; random?: () => number } = {},
): Promise<{ place: PlaceCard | null; candidates: number }> {
  const candidates = await listPlaces(db, actorId, listId, { ...filters, status: "todo" });
  if (candidates.length === 0) {
    recordEvent({ type: "pick_tapped", userId: actorId, listId, props: { placeId: null } });
    return { place: null, candidates: 0 };
  }
  const place = pickOne(candidates, options);
  if (!place) throw new DomainError("not_found", "جایی برای انتخاب پیدا نشد");
  recordEvent({ type: "pick_tapped", userId: actorId, listId, props: { placeId: place.id } });
  return { place, candidates: candidates.length };
}
