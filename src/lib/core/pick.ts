import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { type PlaceCard, type PlaceFilters, listPlaces } from "./places";
import { type WantSummary, pickWeight } from "./wants";

/**
 * Picks one place at random, weighted by the members' wants (#240): every candidate has a positive base weight of 1,
 * each «بریم» adds 1 and each «حتماً بریم» adds 2, so a place nobody chose can still come up.
 * `excludeId` is the one just shown, so "another one" never repeats it unless it is the only choice.
 */
export function pickOne<T extends { id: string; want: Pick<WantSummary, "score"> }>(
  candidates: T[],
  options: { excludeId?: string; random?: () => number } = {},
): T | null {
  const random = options.random ?? Math.random;
  let pool = candidates;
  if (options.excludeId && candidates.length > 1) {
    pool = candidates.filter((c) => c.id !== options.excludeId);
  }
  if (pool.length === 0) return null;
  const total = pool.reduce((sum, c) => sum + pickWeight(c.want), 0);
  let roll = random() * total;
  for (const c of pool) {
    roll -= pickWeight(c.want);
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
