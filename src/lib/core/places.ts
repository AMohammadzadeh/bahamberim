import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { config } from "../config";
import { PLACE_NAME_MAX } from "../place-name";
import { PLACE_METHODS } from "../product-event";
import {
  type PermissionKey,
  type PlaceStatus,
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
import { type PlaceFilters, applyFilters } from "./place-filters";
import { notifyPlaceEvent } from "./notify";
import type { PushQueue } from "./push";
import { automaticWant, listWants, orderByWants, type WantSummary, wantsActive } from "./wants";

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

const CITY_MAX = 80;
const ADDRESS_MAX = 200;
/** Refusal for a save whose screen was opened before someone else changed the place (#202). */
const PLACE_CHANGED = "این جا بعد از باز کردن فرم تغییر کرده. صفحه رو تازه کن و تغییرها رو دوباره بررسی کن.";

const placeSchema = z
  .object({
    name: z.string().trim().min(1, "اسم جا رو بنویس").max(PLACE_NAME_MAX, "اسم جا خیلی بلنده"),
    method: z.enum(PLACE_METHODS).default("manual"),
    city: text(CITY_MAX, "اسم شهر خیلی بلنده"),
    address: text(ADDRESS_MAX, "آدرس خیلی بلنده"),
    typeId: z.string().nullish(),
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
      note: data.note,
      sourceUrl: data.sourceUrl,
    })
    // Compare and write in one statement: a read followed by an unconditional update races.
    .where(and(
      eq(places.id, placeId),
      isNull(places.deletedAt),
      eq(places.name, before.name),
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
    throw new DomainError("conflict", PLACE_CHANGED);
  }
}

/** Where a place is and what its address says, as the pin screen saw it when it opened. */
const spotSchema = z.object({
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
});
export type PlaceSpot = z.infer<typeof spotSchema>;

/** Reverse geocoding of the new spot; null when the lookup found nothing or failed. */
export type SpotLookup = (point: { lat: number; lng: number }) => Promise<{ label: string; city: string | null } | null>;

// A map reports its centre with float noise; closer than this (about 10 cm) is the same spot.
const SAME_SPOT = 1e-6;

/**
 * Sets or changes only the location of a place (the pin screen). A new spot takes the address and city the lookup
 * gives for it, or none when the lookup fails, so the place never shows the old spot's address. Name, notes, wants
 * and visits are never touched. `before` is what the screen opened on: if the spot or address changed since, the
 * write is refused instead of silently replacing another member's change (#202's rule).
 */
export async function setPlaceLocation(
  db: Db,
  actorId: string,
  placeId: string,
  location: { lat: number; lng: number },
  opened: PlaceSpot,
  lookup: SpotLookup,
): Promise<void> {
  const { place, access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "edit")) throw new DomainError("forbidden", "اجازه‌ی ویرایش رو نداری");
  // the client's copy of what it opened on; a malformed one cannot be compared, so it is refused like a stale one
  const parsedSpot = spotSchema.safeParse(opened);
  if (!parsedSpot.success) throw new DomainError("conflict", PLACE_CHANGED);
  const before = parsedSpot.data;
  const ok =
    Number.isFinite(location.lat) && Number.isFinite(location.lng) && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180;
  if (!ok) throw new DomainError("invalid", "مختصات درست نیست");

  const unchanged =
    before.lat != null && before.lng != null &&
    Math.abs(before.lat - location.lat) < SAME_SPOT && Math.abs(before.lng - location.lng) < SAME_SPOT;
  const stale = () => new DomainError("conflict", PLACE_CHANGED);
  const sameAsBefore = (p: PlaceSpot) =>
    p.lat === before.lat && p.lng === before.lng && p.address === before.address && p.city === before.city;
  if (unchanged) {
    if (!sameAsBefore(place)) throw stale();
    return;
  }

  let found: Awaited<ReturnType<SpotLookup>> = null;
  try {
    found = await lookup(location);
  } catch {
    found = null;
  }
  // a lookup label is not the person's input: cut it to the columns' limits rather than refuse the move
  const fit = (v: string | null | undefined, max: number) => v?.trim().slice(0, max).trim() || null;
  const updated = await db
    .update(places)
    .set({ lat: location.lat, lng: location.lng, address: fit(found?.label, ADDRESS_MAX), city: fit(found?.city, CITY_MAX) })
    // Compare and write in one statement, as editPlace does.
    .where(and(
      eq(places.id, placeId),
      isNull(places.deletedAt),
      sql`${places.lat} is not distinct from ${before.lat}`,
      sql`${places.lng} is not distinct from ${before.lng}`,
      sql`${places.address} is not distinct from ${before.address}`,
      sql`${places.city} is not distinct from ${before.city}`,
    ))
    .returning({ id: places.id });
  if (updated.length === 0) throw stale();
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
  note: string | null;
  status: PlaceStatus;
  typeId: string | null;
  typeName: string | null;
  typeIcon: string | null;
  distanceKm: number | null;
  createdBy: string;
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
      note: places.note,
      status: places.status,
      typeId: places.typeId,
      typeName: listTypes.name,
      typeIcon: listTypes.icon,
      createdBy: places.createdBy,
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

  // #239's order: places everyone wants, then weighted count, then newest (one member: strong first, then newest).
  return orderByWants(cards, wantRead.memberCount);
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
    listName: access.personalName ?? access.list.name,
    visits: visitRows.map((r) => ({ ...r.visit, byName: r.byName })),
    can: { edit: can(access, "edit"), delete: can(access, "delete"), visit: can(access, "visit") },
  };
}

export type { PlaceFilters };
