import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { config } from "../config";
import { PLACE_METHODS } from "../product-event";
import {
  type PermissionKey,
  type PlaceStatus,
  type Priority,
  listTypes,
  places,
  users,
  visits,
} from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { type ListAccess, can, requireMember, requirePermission } from "./lists";
import type { Mailer } from "./mailer";
import { type PlaceFilters, PRIORITY_WEIGHT, applyFilters } from "./place-filters";
import { notifyPlaceEvent } from "./notify";
import type { PushQueue } from "./push";
import { automaticWant, listWants, type WantSummary, wantsActive } from "./wants";

const PRIORITIES = ["low", "normal", "high"] as const;

const text = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .nullish()
    .transform((v) => (v ? v : null));

const urlText = z
  .string()
  .trim()
  .max(2000, "لینک خیلی بلنده")
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), "لینک باید با http یا https شروع بشه");

const coordinate = (min: number, max: number) => z.number().min(min).max(max).nullish();

const placeSchema = z
  .object({
    name: z.string().trim().min(1, "اسم جا رو بنویس").max(120, "اسم جا خیلی بلنده"),
    method: z.enum(PLACE_METHODS).default("manual"),
    city: text(80, "اسم شهر خیلی بلنده"),
    address: text(200, "آدرس خیلی بلنده"),
    typeId: z.string().nullish(),
    priority: z.enum(PRIORITIES).default("normal"),
    note: text(1000, "یادداشت خیلی بلنده"),
    sourceUrl: urlText,
    lat: coordinate(-90, 90),
    lng: coordinate(-180, 180),
  })
  .refine((p) => (p.lat == null) === (p.lng == null), "مختصات ناقصه");

export type PlaceInput = z.input<typeof placeSchema>;

function parsePlace(input: PlaceInput) {
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
  return parsed.data;
}

async function assertTypeInList(db: Db, listId: string, typeId: string | null | undefined) {
  if (!typeId) return null;
  const [row] = await db
    .select({ id: listTypes.id })
    .from(listTypes)
    .where(and(eq(listTypes.id, typeId), eq(listTypes.listId, listId)));
  if (!row) throw new DomainError("invalid", "این دسته‌بندی مال این لیست نیست");
  return row.id;
}

/** Adds a place to a list, then tells the other members who asked to hear about it. */
export async function addPlace(
  db: Db,
  mailer: Mailer,
  actorId: string,
  listId: string,
  input: PlaceInput,
  now = new Date(),
  push?: PushQueue,
): Promise<typeof places.$inferSelect> {
  const access = await requirePermission(db, listId, actorId, "add");
  const data = parsePlace(input);
  const typeId = await assertTypeInList(db, listId, data.typeId);

  const { place, selected } = await db.transaction(async (tx) => {
    await wantsActive(tx);
    const [place] = await tx
      .insert(places)
      .values({
        listId,
        typeId,
        name: data.name,
        city: data.city,
        address: data.address,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        priority: data.priority,
        note: data.note,
        sourceUrl: data.sourceUrl,
        createdBy: actorId,
        createdAt: now,
      })
      .returning();
    const selected = await automaticWant(tx, actorId, place.id, false);
    return { place, selected };
  });
  if (selected) recordEvent({ type: "want_changed", userId: actorId, listId, props: { placeId: place.id, level: "ordinary" } }, now);

  await notifyPlaceEvent(db, mailer, "added", { listId: access.list.id, listName: access.list.name, actorId, placeName: place.name }, push);
  recordEvent({ type: "place_added", userId: actorId, listId, props: { placeId: place.id, method: data.method } }, now);
  return place;
}

interface LoadedPlace {
  place: typeof places.$inferSelect;
  access: ListAccess;
}

async function loadPlace(
  db: Db,
  actorId: string,
  placeId: string,
  options: { includeDeleted?: boolean } = {},
): Promise<LoadedPlace> {
  const [place] = await db.select().from(places).where(eq(places.id, placeId));
  if (!place || (place.deletedAt && !options.includeDeleted)) {
    throw new DomainError("not_found", "این جا پیدا نشد");
  }
  const access = await requireMember(db, place.listId, actorId);
  return { place, access };
}

export async function editPlace(
  db: Db,
  actorId: string,
  placeId: string,
  input: PlaceInput,
  original: PlaceInput | undefined,
): Promise<void> {
  const { place, access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "edit")) throw new DomainError("forbidden", "اجازه‌ی ویرایش رو نداری");
  // An already-open client from before snapshot checking sends no original values.
  if (original === undefined) {
    throw new DomainError("conflict", "این فرم قدیمیه. صفحه رو تازه کن و تغییرها رو دوباره بررسی کن.");
  }
  const data = parsePlace(input);
  const before = parsePlace(original);
  const typeId = await assertTypeInList(db, place.listId, data.typeId);
  const updated = await db
    .update(places)
    .set({
      typeId,
      name: data.name,
      city: data.city,
      address: data.address,
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      priority: data.priority,
      note: data.note,
      sourceUrl: data.sourceUrl,
    })
    // Compare and write in one statement: a read followed by an unconditional update races.
    .where(and(
      eq(places.id, placeId),
      isNull(places.deletedAt),
      eq(places.name, before.name),
      eq(places.priority, before.priority),
      sql`${places.typeId} is not distinct from ${before.typeId ?? null}`,
      sql`${places.city} is not distinct from ${before.city}`,
      sql`${places.address} is not distinct from ${before.address}`,
      sql`${places.note} is not distinct from ${before.note}`,
      sql`${places.sourceUrl} is not distinct from ${before.sourceUrl}`,
      sql`${places.lat} is not distinct from ${before.lat ?? null}`,
      sql`${places.lng} is not distinct from ${before.lng ?? null}`,
    ))
    .returning({ id: places.id });
  if (updated.length === 0) {
    throw new DomainError("conflict", "این جا بعد از باز کردن فرم تغییر کرده. صفحه رو تازه کن و تغییرها رو دوباره بررسی کن.");
  }
}

/** Sets or changes only the location of a place (the pin screen). */
export async function setPlaceLocation(
  db: Db,
  actorId: string,
  placeId: string,
  location: { lat: number; lng: number },
): Promise<void> {
  const { access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "edit")) throw new DomainError("forbidden", "اجازه‌ی ویرایش رو نداری");
  const ok =
    Number.isFinite(location.lat) && Number.isFinite(location.lng) && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180;
  if (!ok) throw new DomainError("invalid", "مختصات درست نیست");
  await db.update(places).set({ lat: location.lat, lng: location.lng }).where(eq(places.id, placeId));
}

/** Soft delete: the place disappears from the list but can be restored for a while. */
export async function deletePlace(db: Db, actorId: string, placeId: string, now = new Date(), mailer?: Mailer, push?: PushQueue): Promise<void> {
  const { place, access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "delete")) throw new DomainError("forbidden", "اجازه‌ی حذف رو نداری");
  await db.update(places).set({ deletedAt: now }).where(eq(places.id, placeId));
  if (mailer) await notifyPlaceEvent(db, mailer, "removed", { listId: access.list.id, listName: access.list.name, actorId, placeName: place.name }, push);
}

export async function restorePlace(db: Db, actorId: string, placeId: string, now = new Date()): Promise<void> {
  const { place, access } = await loadPlace(db, actorId, placeId, { includeDeleted: true });
  if (!can(access, "delete")) throw new DomainError("forbidden", "اجازه‌ی برگردوندن رو نداری");
  if (!place.deletedAt) return;
  const limit = place.deletedAt.getTime() + config.restoreDays * 86_400_000;
  if (now.getTime() > limit) {
    throw new DomainError("expired", "بیشتر از ۳۰ روز گذشته و دیگه نمی‌شه برش گردوند");
  }
  await db.update(places).set({ deletedAt: null }).where(eq(places.id, placeId));
}

export interface DeletedPlace {
  id: string;
  name: string;
  deletedAt: Date;
}

/** Deleted places that can still be restored. Only for people who may delete. */
export async function listRestorablePlaces(
  db: Db,
  actorId: string,
  listId: string,
  now = new Date(),
): Promise<DeletedPlace[]> {
  const access = await requireMember(db, listId, actorId);
  if (!can(access, "delete")) return [];
  const rows = await db
    .select({ id: places.id, name: places.name, deletedAt: places.deletedAt })
    .from(places)
    .where(and(eq(places.listId, listId), isNotNull(places.deletedAt)))
    .orderBy(desc(places.deletedAt));
  const cutoff = now.getTime() - config.restoreDays * 86_400_000;
  return rows
    .filter((r): r is DeletedPlace => r.deletedAt !== null && r.deletedAt.getTime() >= cutoff);
}

export interface PlaceCard {
  id: string;
  listId: string;
  name: string;
  city: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  priority: Priority;
  note: string | null;
  status: PlaceStatus;
  typeId: string | null;
  typeName: string | null;
  typeIcon: string | null;
  distanceKm: number | null;
  createdAt: Date;
  want: WantSummary;
}

export async function listPlaces(
  db: Db,
  actorId: string,
  listId: string,
  filters: PlaceFilters = {},
): Promise<PlaceCard[]> {
  await requireMember(db, listId, actorId);
  const rows = await db
    .select({
      id: places.id,
      listId: places.listId,
      name: places.name,
      city: places.city,
      address: places.address,
      lat: places.lat,
      lng: places.lng,
      priority: places.priority,
      note: places.note,
      status: places.status,
      typeId: places.typeId,
      typeName: listTypes.name,
      typeIcon: listTypes.icon,
      createdAt: places.createdAt,
    })
    .from(places)
    .leftJoin(listTypes, eq(listTypes.id, places.typeId))
    .where(and(eq(places.listId, listId), isNull(places.deletedAt)))
    .orderBy(desc(places.createdAt));

  const wantRead = await listWants(db, actorId, listId);
  const base: PlaceCard[] = rows.map((r) => ({ ...r, distanceKm: null,
    want: (r.status === "todo" ? wantRead.byPlace.get(r.id) : undefined) ?? { members: [], score: 0, everyone: false },
  }));
  const cards = applyFilters(base, filters) as PlaceCard[];

  // Important places first; within the same priority the newest first (the query order is kept).
  return cards
    .map((c, i) => ({ c, i }))
    .sort((a, b) => PRIORITY_WEIGHT[b.c.priority] - PRIORITY_WEIGHT[a.c.priority] || a.i - b.i)
    .map(({ c }) => c);
}

export interface PlaceDetails {
  place: typeof places.$inferSelect;
  typeName: string | null;
  typeIcon: string | null;
  addedByName: string | null;
  listName: string;
  visits: (typeof visits.$inferSelect & { byName: string | null })[];
  can: Record<Extract<PermissionKey, "edit" | "delete" | "visit">, boolean>;
}

export async function getPlaceDetails(db: Db, actorId: string, placeId: string): Promise<PlaceDetails> {
  const { place, access } = await loadPlace(db, actorId, placeId);
  const [type] = place.typeId
    ? await db.select().from(listTypes).where(eq(listTypes.id, place.typeId))
    : [];
  const [adder] = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, place.createdBy));
  const visitRows = await db
    .select({ visit: visits, byName: users.name })
    .from(visits)
    .leftJoin(users, eq(users.id, visits.createdBy))
    .where(eq(visits.placeId, placeId))
    .orderBy(desc(visits.visitedOn), desc(visits.createdAt));
  return {
    place,
    typeName: type?.name ?? null,
    typeIcon: type?.icon ?? null,
    addedByName: adder?.name ?? null,
    listName: access.list.name,
    visits: visitRows.map((r) => ({ ...r.visit, byName: r.byName })),
    can: { edit: can(access, "edit"), delete: can(access, "delete"), visit: can(access, "visit") },
  };
}

export { PRIORITY_WEIGHT };
export type { PlaceFilters };
