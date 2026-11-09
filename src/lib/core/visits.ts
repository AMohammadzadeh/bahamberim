import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { type PlaceStatus, listTypes, lists, places, users, visits } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { can, requireMember } from "./lists";
import type { Mailer } from "./mailer";
import { notifyPlaceEvent } from "./notify";
import type { PushQueue } from "./push";
import { automaticWant, wantsActive } from "./wants";

const visitSchema = z.object({
  visitedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ درست نیست"),
  rating: z.number().int().min(1).max(5).nullish(),
  note: z
    .string()
    .trim()
    .max(1000, "یادداشت خیلی بلنده")
    .nullish()
    .transform((v) => (v ? v : null)),
  goAgain: z.boolean().default(false),
});

export type VisitInput = z.input<typeof visitSchema>;

function parseVisit(input: VisitInput) {
  const parsed = visitSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
  return parsed.data;
}

/**
 * The place is "done" when its latest visit does not say "go again"; no visits means still to do.
 * When the status changes and a mailer is given, the other members are told (by email, and by phone when a push queue is given).
 */
async function recalcStatus<T>(db: Db, placeId: string,
  change: { mailer?: Mailer; push?: PushQueue; actorId: string; reopen?: boolean },
  mutate: (tx: Db) => Promise<{ value: T; resetVisitId?: string }>,
): Promise<T> {
  const { before, status, selected, value } = await db.transaction(async (tx) => {
    await wantsActive(tx);
    const [before] = await tx.select({ status: places.status, name: places.name, listId: places.listId }).from(places).where(eq(places.id, placeId)).for("update");
    await loadPlaceAccess(tx, change.actorId, placeId);
    const mutation = await mutate(tx);
    const [latest] = await tx
      .select({ id: visits.id, goAgain: visits.goAgain })
      .from(visits)
      .where(eq(visits.placeId, placeId))
      .orderBy(desc(visits.visitedOn), desc(visits.createdAt))
      .limit(1);
    const status: PlaceStatus = !latest || latest.goAgain ? "todo" : "done";
    await tx.update(places).set({ status }).where(eq(places.id, placeId));
    let selected = false;
    if (status === "todo" && ((change.reopen && before.status === "done") ||
        (mutation.resetVisitId && latest?.id === mutation.resetVisitId && latest.goAgain))) {
      selected = await automaticWant(tx, change.actorId, placeId, true);
    }
    return { before, status, selected, value: mutation.value };
  });
  if (selected) recordEvent({ type: "want_changed", userId: change.actorId, listId: before.listId, props: { placeId, level: "ordinary" } });
  if (change.mailer && before.status !== status) {
    const [list] = await db.select({ name: lists.name }).from(lists).where(eq(lists.id, before.listId));
    await notifyPlaceEvent(db, change.mailer, status === "done" ? "visited" : "reopened", {
      listId: before.listId,
      listName: list?.name ?? "",
      actorId: change.actorId,
      placeName: before.name,
    }, change.push);
  }
  return value;
}

async function loadPlaceAccess(db: Db, actorId: string, placeId: string) {
  const [place] = await db.select().from(places).where(eq(places.id, placeId));
  if (!place || place.deletedAt) throw new DomainError("not_found", "این جا پیدا نشد");
  const access = await requireMember(db, place.listId, actorId);
  if (!can(access, "visit")) throw new DomainError("forbidden", "اجازه‌ی ثبت «رفتیم» رو نداری");
  return { place, access };
}

export async function markVisited(
  db: Db,
  actorId: string,
  placeId: string,
  input: VisitInput,
  now = new Date(),
  mailer?: Mailer,
  push?: PushQueue,
): Promise<string> {
  const { place } = await loadPlaceAccess(db, actorId, placeId);
  const data = parseVisit(input);
  const visitId = await recalcStatus(db, placeId, { mailer, push, actorId }, async (tx) => {
    const [visit] = await tx
      .insert(visits)
      .values({
        placeId,
        visitedOn: data.visitedOn,
        rating: data.rating ?? null,
        note: data.note,
        goAgain: data.goAgain,
        createdBy: actorId,
        createdAt: now,
      })
      .returning({ id: visits.id });
    return { value: visit.id, resetVisitId: data.goAgain ? visit.id : undefined };
  });
  recordEvent({ type: "visit_recorded", userId: actorId, listId: place.listId, props: { placeId, visitId } }, now);
  return visitId;
}

async function loadVisit(db: Db, actorId: string, visitId: string) {
  const [visit] = await db.select().from(visits).where(eq(visits.id, visitId));
  if (!visit) throw new DomainError("not_found", "این بازدید پیدا نشد");
  await loadPlaceAccess(db, actorId, visit.placeId);
  return visit;
}

export async function editVisit(
  db: Db,
  actorId: string,
  visitId: string,
  input: VisitInput,
  mailer?: Mailer,
  push?: PushQueue,
): Promise<void> {
  const visit = await loadVisit(db, actorId, visitId);
  const data = parseVisit(input);
  await recalcStatus(db, visit.placeId, { mailer, push, actorId }, async (tx) => {
    const current = await loadVisit(tx, actorId, visitId);
    await tx
      .update(visits)
      .set({ visitedOn: data.visitedOn, rating: data.rating ?? null, note: data.note, goAgain: data.goAgain })
      .where(eq(visits.id, visitId));
    return { value: undefined, resetVisitId: data.goAgain && !current.goAgain ? visit.id : undefined };
  });
}

export async function removeVisit(db: Db, actorId: string, visitId: string, mailer?: Mailer, push?: PushQueue): Promise<void> {
  const visit = await loadVisit(db, actorId, visitId);
  await recalcStatus(db, visit.placeId, { mailer, push, actorId }, async (tx) => {
    await tx.delete(visits).where(eq(visits.id, visitId));
    return { value: undefined };
  });
}

export interface VisitEntry {
  visitId: string;
  placeId: string;
  placeName: string;
  typeId: string | null;
  typeName: string | null;
  typeIcon: string | null;
  visitedOn: string;
  rating: number | null;
  note: string | null;
  goAgain: boolean;
  byName: string | null;
}

export interface VisitHistory {
  entries: VisitEntry[];
  /** distinct places visited at least once */
  placesVisited: number;
  byType: { typeId: string | null; name: string; count: number }[];
}

/** Everything the list has done, newest first, with the summary shown on top of the history. */
export async function visitHistory(
  db: Db,
  actorId: string,
  listId: string,
  filters: { typeId?: string } = {},
): Promise<VisitHistory> {
  await requireMember(db, listId, actorId);
  const rows = await db
    .select({
      visitId: visits.id,
      placeId: places.id,
      placeName: places.name,
      typeId: places.typeId,
      typeName: listTypes.name,
      typeIcon: listTypes.icon,
      visitedOn: visits.visitedOn,
      rating: visits.rating,
      note: visits.note,
      goAgain: visits.goAgain,
      byName: users.name,
      createdAt: visits.createdAt,
    })
    .from(visits)
    .innerJoin(places, eq(places.id, visits.placeId))
    .leftJoin(listTypes, eq(listTypes.id, places.typeId))
    .leftJoin(users, eq(users.id, visits.createdBy))
    .where(and(eq(places.listId, listId), isNull(places.deletedAt)))
    .orderBy(desc(visits.visitedOn), desc(visits.createdAt));

  // summary counts every visited place once, whatever filter is on
  const seen = new Map<string, { typeId: string | null; name: string }>();
  for (const r of rows) {
    if (!seen.has(r.placeId)) seen.set(r.placeId, { typeId: r.typeId, name: r.typeName ?? "بدون دسته‌بندی" });
  }
  const byTypeMap = new Map<string | null, { typeId: string | null; name: string; count: number }>();
  for (const p of seen.values()) {
    const entry = byTypeMap.get(p.typeId) ?? { typeId: p.typeId, name: p.name, count: 0 };
    entry.count += 1;
    byTypeMap.set(p.typeId, entry);
  }

  const entries = rows
    .filter((r) => (filters.typeId === "none" ? r.typeId === null : filters.typeId ? r.typeId === filters.typeId : true))
    .map((r) => ({
      visitId: r.visitId,
      placeId: r.placeId,
      placeName: r.placeName,
      typeId: r.typeId,
      typeName: r.typeName,
      typeIcon: r.typeIcon,
      visitedOn: r.visitedOn,
      rating: r.rating,
      note: r.note,
      goAgain: r.goAgain,
      byName: r.byName,
    }));
  return { entries, placesVisited: seen.size, byType: [...byTypeMap.values()] };
}

/** "Go again": a visited place goes back to the to-do list, keeping its visits. */
export async function reopenPlace(db: Db, actorId: string, placeId: string, mailer?: Mailer, push?: PushQueue): Promise<void> {
  await recalcStatus(db, placeId, { mailer, push, actorId, reopen: true }, async (tx) => {
    const [latest] = await tx
      .select({ id: visits.id })
      .from(visits)
      .where(eq(visits.placeId, placeId))
      .orderBy(desc(visits.visitedOn), desc(visits.createdAt))
      .limit(1);
    if (latest) await tx.update(visits).set({ goAgain: true }).where(eq(visits.id, latest.id));
    return { value: undefined };
  });
}
