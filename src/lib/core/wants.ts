import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { lists, memberships, places, users, wantIntents, wantLifecycle, wants } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { requireMember } from "./lists";

const conflict = () => new DomainError("conflict", "این انتخاب تغییر کرده. صفحه رو تازه کن و دوباره بررسی کن.");

/** Every writer holds this lock until commit. Conversion takes its exclusive counterpart. */
async function lockLifecycle(db: Db) {
  const [gate] = await db.select().from(wantLifecycle).where(eq(wantLifecycle.id, 1)).for("share");
  return gate;
}

export async function wantsActive(db: Db): Promise<boolean> {
  const gate = await lockLifecycle(db);
  return gate?.active ?? false;
}

async function lockMember(db: Db, listId: string, actorId: string) {
  await requireMember(db, listId, actorId);
  const [member] = await db.select().from(memberships)
    .where(and(eq(memberships.listId, listId), eq(memberships.userId, actorId))).for("key share");
  if (!member) throw new DomainError("not_found", "این لیست پیدا نشد");
  return member;
}

const requestSchema = z.strictObject({
  level: z.enum(["none", "ordinary", "strong"]),
  membershipGeneration: z.uuid(),
  placeGeneration: z.uuid(),
  streamId: z.uuid(),
  sequence: z.number().int().min(1).max(2_147_483_646),
  expectedRevision: z.number().int().min(0).max(2_147_483_646),
});
export type WantRequest = z.infer<typeof requestSchema>;

/** Actor comes from authentication. There is deliberately no target member argument. */
export async function setWant(db: Db, actorId: string, placeId: string, input: WantRequest) {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("invalid", "انتخاب درست نیست. صفحه رو تازه کن.");
  const request = parsed.data;
  const result = await db.transaction(async (tx) => {
    if (!await wantsActive(tx)) throw new DomainError("unavailable", "این انتخاب هنوز فعال نیست.");
    const [place] = await tx.select().from(places).where(and(eq(places.id, placeId), isNull(places.deletedAt))).for("update");
    if (!place) throw new DomainError("not_found", "این جا پیدا نشد");
    const member = await lockMember(tx, place.listId, actorId);
    if (member.wantGeneration !== request.membershipGeneration || place.wantGeneration !== request.placeGeneration) throw conflict();
    if (place.status !== "todo") throw conflict();
    const key = and(eq(wantIntents.placeId, placeId), eq(wantIntents.userId, actorId));
    const [cursor] = await tx.select().from(wantIntents).where(key);
    if (cursor?.streamId === request.streamId) {
      if (request.sequence < cursor.sequence) return { changed: false, revision: cursor.revision, listId: place.listId };
      if (request.sequence === cursor.sequence) {
        if (request.level !== cursor.level) throw conflict();
        return { changed: false, revision: cursor.revision, listId: place.listId };
      }
    } else if (request.expectedRevision !== (cursor?.revision ?? 0)) throw conflict();
    const [before] = await tx.select().from(wants).where(and(eq(wants.placeId, placeId), eq(wants.userId, actorId)));
    const revision = (cursor?.revision ?? 0) + 1;
    await tx.insert(wantIntents).values({ placeId, listId: place.listId, userId: actorId,
      streamId: request.streamId, sequence: request.sequence, revision, level: request.level,
    }).onConflictDoUpdate({ target: [wantIntents.placeId, wantIntents.userId], set: {
      streamId: request.streamId, sequence: request.sequence, revision, level: request.level,
    } });
    if (request.level === "none") {
      await tx.delete(wants).where(and(eq(wants.placeId, placeId), eq(wants.userId, actorId)));
    } else {
      await tx.insert(wants).values({ placeId, listId: place.listId, userId: actorId, level: request.level, source: "organic" })
        .onConflictDoUpdate({ target: [wants.placeId, wants.userId], set: { level: request.level, source: "organic" } });
    }
    return { changed: (before?.level ?? "none") !== request.level, revision, listId: place.listId };
  });
  if (result.changed) recordEvent({ type: "want_changed", userId: actorId, listId: result.listId, props: { placeId, level: request.level } });
  return { changed: result.changed, revision: result.revision };
}

/** Caller owns a transaction. Pause stops selection, never post-conversion round invalidation. */
export async function automaticWant(db: Db, actorId: string, placeId: string, reset: boolean) {
  const gate = await lockLifecycle(db);
  if (!gate?.convertedAt) return false;
  const [place] = await db.select().from(places).where(eq(places.id, placeId)).for("update");
  await lockMember(db, place.listId, actorId);
  if (reset) {
    await db.delete(wants).where(eq(wants.placeId, placeId));
    await db.delete(wantIntents).where(eq(wantIntents.placeId, placeId));
    await db.update(places).set({ wantGeneration: crypto.randomUUID() }).where(eq(places.id, placeId));
  }
  if (!gate.active) return false;
  const added = await db.insert(wants).values({ placeId, listId: place.listId, userId: actorId, level: "ordinary", source: "organic" }).onConflictDoNothing().returning();
  return added.length > 0;
}

/** #240 uses these opaque generations and revision when constructing a command. */
export async function getWantState(db: Db, actorId: string, placeId: string) {
  return db.transaction(async (tx) => {
    const [place] = await tx.select().from(places).where(and(eq(places.id, placeId), isNull(places.deletedAt)));
    if (!place) throw new DomainError("not_found", "این جا پیدا نشد");
    await requireMember(tx, place.listId, actorId);
    const [member] = await tx.select().from(memberships).where(and(eq(memberships.listId, place.listId), eq(memberships.userId, actorId)));
    const [cursor] = await tx.select().from(wantIntents).where(and(eq(wantIntents.placeId, placeId), eq(wantIntents.userId, actorId)));
    return { membershipGeneration: member.wantGeneration, placeGeneration: place.wantGeneration, expectedRevision: cursor?.revision ?? 0 };
  }, { isolationLevel: "repeatable read" });
}

export type MyLevel = "none" | "ordinary" | "strong";

/** The actor's own level and the opaque tokens for their next command (the #240 conflict refresh). */
export async function readMyWant(db: Db, actorId: string, placeId: string) {
  return db.transaction(async (tx) => {
    const [place] = await tx.select().from(places).where(and(eq(places.id, placeId), isNull(places.deletedAt)));
    if (!place) throw new DomainError("not_found", "این جا پیدا نشد");
    await requireMember(tx, place.listId, actorId);
    const [gate] = await tx.select().from(wantLifecycle).where(eq(wantLifecycle.id, 1));
    const [member] = await tx.select().from(memberships).where(and(eq(memberships.listId, place.listId), eq(memberships.userId, actorId)));
    const [cursor] = await tx.select().from(wantIntents).where(and(eq(wantIntents.placeId, placeId), eq(wantIntents.userId, actorId)));
    const [mine] = await tx.select().from(wants).where(and(eq(wants.placeId, placeId), eq(wants.userId, actorId)));
    return {
      active: gate?.active ?? false,
      open: place.status === "todo",
      level: (place.status === "todo" ? mine?.level ?? "none" : "none") as MyLevel,
      membershipGeneration: member.wantGeneration,
      placeGeneration: place.wantGeneration,
      revision: cursor?.revision ?? 0,
    };
  }, { isolationLevel: "repeatable read" });
}

/**
 * Everything a list screen needs to construct the actor's commands, batched: whether wants are on, the actor's
 * membership generation, and per not-deleted place its generation and the actor's cursor revision.
 */
export async function listWantTokens(db: Db, actorId: string, listId: string) {
  return db.transaction(async (tx) => {
    await requireMember(tx, listId, actorId);
    const [gate] = await tx.select().from(wantLifecycle).where(eq(wantLifecycle.id, 1));
    const [member] = await tx.select().from(memberships).where(and(eq(memberships.listId, listId), eq(memberships.userId, actorId)));
    const rows = await tx.select({ id: places.id, generation: places.wantGeneration, revision: wantIntents.revision })
      .from(places)
      .leftJoin(wantIntents, and(eq(wantIntents.placeId, places.id), eq(wantIntents.userId, actorId)))
      .where(and(eq(places.listId, listId), isNull(places.deletedAt)));
    return {
      active: gate?.active ?? false,
      membershipGeneration: member.wantGeneration,
      places: new Map(rows.map((r) => [r.id, { placeGeneration: r.generation, revision: r.revision ?? 0 }])),
    };
  }, { isolationLevel: "repeatable read" });
}

/**
 * Pick-one weight (#240): a positive base so a place nobody chose stays pickable, plus each want's weight
 * (ordinary 1, strong 2). No wants: 1 · one «بریم»: 2 · one «حتماً بریم»: 3 · two «حتماً بریم»: 5.
 */
export const PICK_BASE_WEIGHT = 1;
export const pickWeight = (want: Pick<WantSummary, "score">) => PICK_BASE_WEIGHT + want.score;

export interface WantSummary {
  members: { userId: string; name: string | null; level: "ordinary" | "strong" }[];
  score: number;
  everyone: boolean;
}

/** Two batched data queries plus authorization, regardless of place count. Pending invites are excluded. */
export async function listWants(db: Db, actorId: string, listId: string) {
  return db.transaction(async (tx) => {
    await requireMember(tx, listId, actorId);
    const members = await tx.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.listId, listId));
    const rows = await tx.select({ placeId: wants.placeId, userId: wants.userId, name: users.name, level: wants.level })
      .from(wants).innerJoin(places, eq(places.id, wants.placeId))
      .innerJoin(memberships, and(eq(memberships.listId, wants.listId), eq(memberships.userId, wants.userId)))
      .innerJoin(users, eq(users.id, wants.userId)).innerJoin(lists, eq(lists.id, places.listId))
      .where(and(eq(places.listId, listId), isNull(lists.deletedAt), isNull(places.deletedAt), eq(places.status, "todo")));
    const byPlace = new Map<string, WantSummary>();
    for (const row of rows) {
      const summary = byPlace.get(row.placeId) ?? { members: [], score: 0, everyone: false };
      summary.members.push({ userId: row.userId, name: row.name, level: row.level });
      summary.score += row.level === "strong" ? 2 : 1;
      summary.everyone = members.length >= 2 && summary.members.length === members.length;
      byPlace.set(row.placeId, summary);
    }
    return { memberCount: members.length, byPlace };
  }, { isolationLevel: "repeatable read" });
}

export interface WantRank {
  /** every current member of the place's list wants it (lists of two or more only) */
  everyone: boolean;
  /** the weight the list's own order uses: ordinary 1 + strong 2 summed; on a one-member list only «حتماً بریم» counts (2) */
  weight: number;
}

/**
 * Ranking keys for to-do places across several lists at once (the weekly reminder, #240 product ruling): each place
 * carries its own list's "everyone" flag and weight, so keys compare across lists with no per-list quota. Places
 * with no wants, and every place while wants are inactive (before cutover or paused), are absent: they tie at
 * { everyone: false, weight: 0 } and fall back to newest first.
 */
export async function wantRanks(db: Db, listIds: string[]): Promise<Map<string, WantRank>> {
  const ranks = new Map<string, WantRank>();
  if (listIds.length === 0) return ranks;
  const [gate] = await db.select().from(wantLifecycle).where(eq(wantLifecycle.id, 1));
  if (!gate?.active) return ranks;
  const counts = await db.select({ listId: memberships.listId, n: sql<number>`count(*)`.mapWith(Number) })
    .from(memberships).where(inArray(memberships.listId, listIds)).groupBy(memberships.listId);
  const memberCount = new Map(counts.map((c) => [c.listId, c.n]));
  const rows = await db.select({ placeId: wants.placeId, listId: wants.listId, level: wants.level })
    .from(wants).innerJoin(places, eq(places.id, wants.placeId))
    .where(and(inArray(wants.listId, listIds), isNull(places.deletedAt), eq(places.status, "todo")));
  const wanting = new Map<string, { n: number; ordinary: number; strong: number; listId: string }>();
  for (const row of rows) {
    const w = wanting.get(row.placeId) ?? { n: 0, ordinary: 0, strong: 0, listId: row.listId };
    w.n += 1;
    if (row.level === "strong") w.strong += 1; else w.ordinary += 1;
    wanting.set(row.placeId, w);
  }
  for (const [placeId, w] of wanting) {
    const members = memberCount.get(w.listId) ?? 0;
    ranks.set(placeId, members >= 2
      ? { everyone: w.n === members, weight: w.ordinary + 2 * w.strong }
      : { everyone: false, weight: 2 * w.strong });
  }
  return ranks;
}

/** Sorts by `wantRanks` keys: everyone first, then weight, then newest, then id (stable across runs). */
export function orderByRank<T extends { id: string; createdAt: Date }>(items: T[], ranks: Map<string, WantRank>): T[] {
  const none: WantRank = { everyone: false, weight: 0 };
  return [...items].sort((a, b) => {
    const x = ranks.get(a.id) ?? none, y = ranks.get(b.id) ?? none;
    return Number(y.everyone) - Number(x.everyone) || y.weight - x.weight ||
      b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}

/** The list order (#240): everyone wants it, then weighted count, then newest; one member: strong first, then newest. */
export function orderByWants<T extends { id: string; createdAt: Date; want: WantSummary }>(cards: T[], memberCount: number): T[] {
  return [...cards].sort((a, b) =>
    (memberCount >= 2 ? Number(b.want.everyone) - Number(a.want.everyone) || b.want.score - a.want.score
      : Number(b.want.score >= 2) - Number(a.want.score >= 2)) ||
    b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
