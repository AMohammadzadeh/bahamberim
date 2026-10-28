import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { config } from "../config";
import {
  type PermissionKey,
  type PlaceStatus,
  type Priority,
  listTypes,
  memberships,
  places,
  users,
  visits,
} from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { type ListAccess, can, requireMember, requirePermission } from "./lists";
import type { Mailer } from "./mailer";
import { type PlaceFilters, PRIORITY_WEIGHT, applyFilters } from "./place-filters";
import { unsubscribeUrl } from "./unsubscribe";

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
  if (!row) throw new DomainError("invalid", "این نوع مال این لیست نیست");
  return row.id;
}

/** Adds a place to a list, then emails the other members who asked to hear about it. */
export async function addPlace(
  db: Db,
  mailer: Mailer,
  actorId: string,
  listId: string,
  input: PlaceInput,
  now = new Date(),
): Promise<typeof places.$inferSelect> {
  const access = await requirePermission(db, listId, actorId, "add");
  const data = parsePlace(input);
  const typeId = await assertTypeInList(db, listId, data.typeId);

  const [place] = await db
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

  await notifyPlaceAdded(db, mailer, access, actorId, place);
  return place;
}

async function notifyPlaceAdded(
  db: Db,
  mailer: Mailer,
  access: ListAccess,
  actorId: string,
  place: typeof places.$inferSelect,
) {
  const people = await db
    .select({ id: users.id, email: users.email, name: users.name, notify: users.notifyAdded })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.listId, access.list.id));
  const actor = people.find((p) => p.id === actorId);
  for (const person of people) {
    // people who signed up with a username and have no verified email cannot be emailed
    if (person.id === actorId || !person.notify || !person.email) continue;
    await mailer.send({
      to: person.email,
      kind: "place_added",
      subject: `«${place.name}» به لیست «${access.list.name}» اضافه شد`,
      body:
        `${actor?.name ?? "یکی از اعضا"} جای «${place.name}» رو به لیست «${access.list.name}» اضافه کرد.\n\n` +
        `${config.appUrl}/l/${access.list.id}\n\n` +
        `برای خاموش کردن این ایمیل‌ها: ${unsubscribeUrl(config.appUrl, person.id, "added")}`,
    });
  }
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
): Promise<void> {
  const { place, access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "edit")) throw new DomainError("forbidden", "اجازه‌ی ویرایش رو نداری");
  const data = parsePlace(input);
  const typeId = await assertTypeInList(db, place.listId, data.typeId);
  await db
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
    .where(eq(places.id, placeId));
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
export async function deletePlace(db: Db, actorId: string, placeId: string, now = new Date()): Promise<void> {
  const { access } = await loadPlace(db, actorId, placeId);
  if (!can(access, "delete")) throw new DomainError("forbidden", "اجازه‌ی حذف رو نداری");
  await db.update(places).set({ deletedAt: now }).where(eq(places.id, placeId));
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

  const base: PlaceCard[] = rows.map((r) => ({ ...r, distanceKm: null }));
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
