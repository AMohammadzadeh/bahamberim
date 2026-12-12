import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  type Audience,
  type ListPermissions,
  type PermissionKey,
  type PermissionValue,
  type Role,
  listTypes,
  lists,
  memberships,
  places,
  users,
} from "../db/schema";
import type { Db } from "../db/types";
import { LIST_NAME_MAX } from "../list-name";
import { DomainError } from "./errors";
import { recordEvent } from "./events";

export const DEFAULT_PERMISSIONS: ListPermissions = {
  add: "all",
  edit: "all",
  visit: "all",
  delete: "creator",
  invite: "creator",
};

export const DEFAULT_TYPES = [
  { name: "رستوران", icon: "fork" },
  { name: "کافه", icon: "cup" },
  { name: "دیدنی", icon: "camera" },
] as const;

const AUDIENCES = ["partner", "friend", "family", "alone"] as const;
const PERMISSION_KEYS = ["add", "edit", "visit", "delete", "invite"] as const;

const listName = z.string().trim().max(LIST_NAME_MAX, "اسم لیست خیلی بلنده.");
const personalNameInput = z.object({ listId: z.uuid().brand<"ListId">(), name: listName });

const createSchema = z.object({
  name: listName.min(1, "اسم لیست رو بنویس"),
  audience: z.enum(AUDIENCES).default("partner"),
  types: z
    .array(z.object({ name: z.string().trim().min(1).max(30, "اسم دسته‌بندی خیلی بلنده"), icon: z.string().optional() }))
    .max(12, "دسته‌بندی‌ها خیلی زیادن")
    .optional(),
});

export interface ListMember {
  userId: string;
  name: string | null;
  email: string | null;
  role: Role;
}

export interface ListAccess {
  list: typeof lists.$inferSelect;
  personalName: string | null;
  role: Role;
}

/** The list and the person's role, or a "not found" error for anyone who is not a member. */
export async function requireMember(db: Db, listId: string, userId: string): Promise<ListAccess> {
  const [row] = await db
    .select({ list: lists, role: memberships.role, personalName: memberships.personalName })
    .from(memberships)
    .innerJoin(lists, eq(lists.id, memberships.listId))
    .where(and(eq(memberships.listId, listId), eq(memberships.userId, userId), isNull(lists.deletedAt)));
  // Outsiders get the same answer as a missing list, so list ids can't be probed.
  if (!row) throw new DomainError("not_found", "این لیست پیدا نشد");
  return row;
}

/** Whether this role may do the action on this list. */
export function can(access: ListAccess, action: PermissionKey): boolean {
  return allows(access.list.permissions[action], access.role);
}

function allows(rule: PermissionValue, role: Role): boolean {
  if (rule === "all") return true;
  if (rule === "creator") return role === "creator";
  return false;
}

export async function requirePermission(
  db: Db,
  listId: string,
  userId: string,
  action: PermissionKey,
): Promise<ListAccess> {
  const access = await requireMember(db, listId, userId);
  if (!can(access, action)) throw new DomainError("forbidden", "اجازه‌ی این کار رو نداری");
  return access;
}

export async function createList(
  db: Db,
  userId: string,
  input: { name: string; audience?: Audience; types?: { name: string; icon?: string }[] },
): Promise<string> {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
  const listId = await db.transaction(async (tx) => {
    const [list] = await tx
      .insert(lists)
      .values({
        name: parsed.data.name,
        audience: parsed.data.audience,
        creatorId: userId,
        permissions: DEFAULT_PERMISSIONS,
      })
      .returning();
    await tx.insert(memberships).values({ listId: list.id, userId, role: "creator" });
    const seen = new Set<string>();
    const starting = (parsed.data.types ?? DEFAULT_TYPES).filter((t) => {
      const key = t.name.trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (starting.length > 0) {
      await tx.insert(listTypes).values(
        starting.map((t, i) => ({
          listId: list.id,
          name: t.name.trim(),
          icon: t.icon && ["fork", "cup", "camera", "tree", "pin"].includes(t.icon) ? t.icon : "pin",
          sortOrder: i,
        })),
      );
    }
    return list.id;
  });
  recordEvent({ type: "list_created", userId, listId, props: {} });
  return listId;
}

export interface ListSummary {
  id: string;
  name: string;
  audience: Audience;
  role: Role;
  placeCount: number;
  doneCount: number;
  memberCount: number;
}

/** Private list titles in the same order used for each list's avatar colour. */
export async function listHeadingsForUser(db: Db, userId: string, action?: PermissionKey) {
  const rows = await db
    .select({
      id: lists.id,
      name: sql<string>`coalesce(${memberships.personalName}, ${lists.name})`,
      audience: lists.audience,
      permissions: lists.permissions,
      role: memberships.role,
    })
    .from(memberships)
    .innerJoin(lists, eq(lists.id, memberships.listId))
    .where(and(eq(memberships.userId, userId), isNull(lists.deletedAt)))
    .orderBy(asc(lists.createdAt), asc(lists.id));
  return rows.flatMap(({ permissions, ...row }) =>
    !action || allows(permissions[action], row.role) ? [row] : []);
}

/** Every list the person belongs to, with counts. */
export async function listsForUser(db: Db, userId: string): Promise<ListSummary[]> {
  const rows = await listHeadingsForUser(db, userId);
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const placeStats = await db
    .select({
      listId: places.listId,
      total: count(),
      done: sql<number>`count(*) filter (where ${places.status} = 'done')`.mapWith(Number),
    })
    .from(places)
    .where(and(sql`${places.listId} in ${ids}`, isNull(places.deletedAt)))
    .groupBy(places.listId);
  const memberStats = await db
    .select({ listId: memberships.listId, total: count() })
    .from(memberships)
    .where(sql`${memberships.listId} in ${ids}`)
    .groupBy(memberships.listId);

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    audience: r.audience,
    role: r.role,
    placeCount: placeStats.find((s) => s.listId === r.id)?.total ?? 0,
    doneCount: placeStats.find((s) => s.listId === r.id)?.done ?? 0,
    memberCount: memberStats.find((s) => s.listId === r.id)?.total ?? 1,
  }));
}

export async function listMembers(db: Db, userId: string, listId: string): Promise<ListMember[]> {
  await requireMember(db, listId, userId);
  const rows = await db
    .select({ userId: users.id, name: users.name, email: users.email, role: memberships.role })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.listId, listId))
    .orderBy(asc(memberships.joinedAt));
  return rows;
}

/** Blank restores the live shared name. A personal name belongs only to the caller's membership. */
export async function setPersonalListName(db: Db, userId: string, input: z.input<typeof personalNameInput>): Promise<void> {
  const parsed = personalNameInput.safeParse(input);
  if (!parsed.success) {
    throw new DomainError("invalid", parsed.error.issues[0].code === "too_big" ? "اسم لیست خیلی بلنده." : "اسم یا شناسهٔ لیست درست نیست.");
  }
  const { listId, name } = parsed.data;
  const [updated] = await db
    .update(memberships)
    .set({ personalName: name || null })
    .from(lists)
    .where(and(eq(memberships.listId, lists.id), eq(lists.id, listId), eq(memberships.userId, userId), isNull(lists.deletedAt)))
    .returning({ id: memberships.listId });
  if (!updated) throw new DomainError("not_found", "این لیست پیدا نشد.");
}

export async function renameList(db: Db, userId: string, listId: string, name: string): Promise<void> {
  const access = await requireMember(db, listId, userId);
  if (access.role !== "creator") throw new DomainError("forbidden", "فقط سازنده‌ی لیست می‌تونه اسمش رو عوض کنه");
  const parsed = createSchema.shape.name.safeParse(name);
  if (!parsed.success) throw new DomainError("invalid", parsed.error.issues[0].message);
  await db.update(lists).set({ name: parsed.data }).where(eq(lists.id, listId));
}

/** Deleting a list hides it for everyone. Only the creator can do it. */
export async function deleteList(db: Db, userId: string, listId: string, now = new Date()): Promise<void> {
  const access = await requireMember(db, listId, userId);
  if (access.role !== "creator") throw new DomainError("forbidden", "فقط سازنده‌ی لیست می‌تونه حذفش کنه");
  await db.update(lists).set({ deletedAt: now }).where(eq(lists.id, listId));
}

export async function updatePermissions(
  db: Db,
  userId: string,
  listId: string,
  changes: Partial<Record<PermissionKey, PermissionValue>>,
): Promise<void> {
  const access = await requireMember(db, listId, userId);
  if (access.role !== "creator") throw new DomainError("forbidden", "فقط سازنده‌ی لیست می‌تونه دسترسی‌ها رو عوض کنه");
  const next = { ...access.list.permissions };
  for (const key of PERMISSION_KEYS) {
    const value = changes[key];
    if (value === undefined) continue;
    const allowed: PermissionValue[] = key === "delete" ? ["all", "creator", "none"] : ["all", "creator"];
    if (!allowed.includes(value)) throw new DomainError("invalid", "این گزینه برای این دسترسی مجاز نیست");
    next[key] = value;
  }
  await db.update(lists).set({ permissions: next }).where(eq(lists.id, listId));
}

/** The creator removes someone, or a member leaves on their own. The creator cannot be removed. */
export async function removeMember(
  db: Db,
  actorId: string,
  listId: string,
  targetUserId: string,
): Promise<void> {
  const access = await requireMember(db, listId, actorId);
  const leavingSelf = actorId === targetUserId;
  if (!leavingSelf && access.role !== "creator") {
    throw new DomainError("forbidden", "فقط سازنده‌ی لیست می‌تونه عضو رو حذف کنه");
  }
  if (targetUserId === access.list.creatorId) {
    throw new DomainError("invalid", "سازنده‌ی لیست رو نمی‌شه حذف کرد");
  }
  await db
    .delete(memberships)
    .where(and(eq(memberships.listId, listId), eq(memberships.userId, targetUserId)));
}
