import { and, asc, count, eq, isNull, max, sql } from "drizzle-orm";
import { z } from "zod";
import { listTypes, places } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { requireMember, requirePermission } from "./lists";

export const TYPE_ICONS = ["fork", "cup", "camera", "tree", "pin"] as const;
export type TypeIcon = (typeof TYPE_ICONS)[number];

const nameSchema = z.string().trim().min(1, "اسم دسته‌بندی رو بنویس").max(30, "اسم دسته‌بندی خیلی بلنده");

export interface PlaceType {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
  placeCount: number;
}

export async function listTypesFor(db: Db, userId: string, listId: string): Promise<PlaceType[]> {
  await requireMember(db, listId, userId);
  const rows = await db
    .select({
      id: listTypes.id,
      name: listTypes.name,
      icon: listTypes.icon,
      sortOrder: listTypes.sortOrder,
      placeCount: sql<number>`count(${places.id}) filter (where ${places.deletedAt} is null)`.mapWith(Number),
    })
    .from(listTypes)
    .leftJoin(places, eq(places.typeId, listTypes.id))
    .where(eq(listTypes.listId, listId))
    .groupBy(listTypes.id)
    .orderBy(asc(listTypes.sortOrder), asc(listTypes.createdAt));
  return rows;
}

export async function addType(
  db: Db,
  userId: string,
  listId: string,
  input: { name: string; icon?: TypeIcon },
): Promise<string> {
  await requirePermission(db, listId, userId, "edit");
  const name = nameSchema.safeParse(input.name);
  if (!name.success) throw new DomainError("invalid", name.error.issues[0].message);
  const [{ top }] = await db
    .select({ top: max(listTypes.sortOrder) })
    .from(listTypes)
    .where(eq(listTypes.listId, listId));
  const [row] = await db
    .insert(listTypes)
    .values({
      listId,
      name: name.data,
      icon: input.icon && TYPE_ICONS.includes(input.icon) ? input.icon : "pin",
      sortOrder: (top ?? -1) + 1,
    })
    .returning({ id: listTypes.id });
  return row.id;
}

async function typeInList(db: Db, listId: string, typeId: string) {
  const [row] = await db
    .select()
    .from(listTypes)
    .where(and(eq(listTypes.id, typeId), eq(listTypes.listId, listId)));
  if (!row) throw new DomainError("not_found", "این دسته‌بندی پیدا نشد");
  return row;
}

export async function renameType(
  db: Db,
  userId: string,
  listId: string,
  typeId: string,
  name: string,
): Promise<void> {
  await requirePermission(db, listId, userId, "edit");
  await typeInList(db, listId, typeId);
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
  await db.update(listTypes).set({ name: parsed.data }).where(eq(listTypes.id, typeId));
}

/** Gives the types the order of `orderedIds`; ids not mentioned keep their relative order at the end. */
export async function reorderTypes(
  db: Db,
  userId: string,
  listId: string,
  orderedIds: string[],
): Promise<void> {
  await requirePermission(db, listId, userId, "edit");
  const current = await db
    .select({ id: listTypes.id })
    .from(listTypes)
    .where(eq(listTypes.listId, listId))
    .orderBy(asc(listTypes.sortOrder));
  const known = new Set(current.map((t) => t.id));
  const first = orderedIds.filter((id) => known.has(id));
  const rest = current.map((t) => t.id).filter((id) => !first.includes(id));
  await db.transaction(async (tx) => {
    for (const [i, id] of [...first, ...rest].entries()) {
      await tx.update(listTypes).set({ sortOrder: i }).where(eq(listTypes.id, id));
    }
  });
}

/** Deleting a type keeps its places; they become "no type". */
export async function deleteType(db: Db, userId: string, listId: string, typeId: string): Promise<void> {
  await requirePermission(db, listId, userId, "edit");
  await typeInList(db, listId, typeId);
  await db.transaction(async (tx) => {
    await tx.update(places).set({ typeId: null }).where(eq(places.typeId, typeId));
    await tx.delete(listTypes).where(eq(listTypes.id, typeId));
  });
}

export async function countPlacesOfType(db: Db, typeId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(places)
    .where(and(eq(places.typeId, typeId), isNull(places.deletedAt)));
  return row.n;
}
