import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { config } from "../config";
import { type ListPermissions, invites, lists, memberships, places, users } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { recordEvent } from "./events";
import { requirePermission } from "./lists";

export interface InviteLink {
  token: string;
  expiresAt: Date;
}

const newToken = () => randomBytes(16).toString("base64url");

/** The list's current link, creating one if there is none (or the last one expired). */
export async function ensureInvite(db: Db, actorId: string, listId: string, now = new Date()): Promise<InviteLink> {
  await requirePermission(db, listId, actorId, "invite");
  const [active] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.listId, listId), isNull(invites.cancelledAt), gt(invites.expiresAt, now)))
    .orderBy(desc(invites.createdAt))
    .limit(1);
  if (active) return { token: active.token, expiresAt: active.expiresAt };
  return createFresh(db, actorId, listId, now);
}

/** The list's current link, or null when there is none (never made, cancelled or expired). */
export async function getActiveInvite(db: Db, actorId: string, listId: string, now = new Date()): Promise<InviteLink | null> {
  await requirePermission(db, listId, actorId, "invite");
  const [active] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.listId, listId), isNull(invites.cancelledAt), gt(invites.expiresAt, now)))
    .orderBy(desc(invites.createdAt))
    .limit(1);
  return active ? { token: active.token, expiresAt: active.expiresAt } : null;
}

/** Cancels every active link of the list and makes a new one. */
export async function renewInvite(db: Db, actorId: string, listId: string, now = new Date()): Promise<InviteLink> {
  await requirePermission(db, listId, actorId, "invite");
  await db
    .update(invites)
    .set({ cancelledAt: now })
    .where(and(eq(invites.listId, listId), isNull(invites.cancelledAt)));
  return createFresh(db, actorId, listId, now);
}

export async function cancelInvites(db: Db, actorId: string, listId: string, now = new Date()): Promise<void> {
  await requirePermission(db, listId, actorId, "invite");
  await db
    .update(invites)
    .set({ cancelledAt: now })
    .where(and(eq(invites.listId, listId), isNull(invites.cancelledAt)));
}

async function createFresh(db: Db, actorId: string, listId: string, now: Date): Promise<InviteLink> {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + config.inviteDays * 86_400_000);
  const [invite] = await db.insert(invites).values({ listId, token, createdBy: actorId, expiresAt, createdAt: now }).returning({ id: invites.id });
  recordEvent({ type: "invite_created", userId: actorId, listId, props: { inviteId: invite.id } }, now);
  return { token, expiresAt };
}

export type InviteStatus = "valid" | "expired" | "cancelled" | "not_found";

export interface InvitePreview {
  status: InviteStatus;
  inviteId?: string;
  listId?: string;
  listName?: string;
  inviterName?: string | null;
  placeCount?: number;
  doneCount?: number;
  samplePlaces?: string[];
  /** what a new member will be allowed to do */
  permissions?: ListPermissions;
}

/** What someone sees when they open a link, before signing in. Reveals nothing for bad links. */
export async function getInvitePreview(db: Db, token: string, { viewerId = null, now = new Date() }: { viewerId?: string | null; now?: Date } = {}): Promise<InvitePreview> {
  const preview = await loadInvitePreview(db, token, now);
  if (preview.status === "valid" && preview.listId && preview.inviteId) {
    // Current members cannot convert into a new membership on this invite.
    const [member] = viewerId ? await db.select({ userId: memberships.userId }).from(memberships)
      .where(and(eq(memberships.listId, preview.listId), eq(memberships.userId, viewerId))).limit(1) : [];
    if (!member) recordEvent({ type: "invite_opened", userId: null, listId: preview.listId, props: { inviteId: preview.inviteId } }, now);
  }
  return preview;
}

async function loadInvitePreview(db: Db, token: string, now: Date): Promise<InvitePreview> {
  const [row] = await db
    .select({
      invite: invites,
      listName: lists.name,
      listPermissions: lists.permissions,
      listDeletedAt: lists.deletedAt,
      inviterName: users.name,
    })
    .from(invites)
    .innerJoin(lists, eq(lists.id, invites.listId))
    .leftJoin(users, eq(users.id, invites.createdBy))
    .where(eq(invites.token, token));
  if (!row || row.listDeletedAt) return { status: "not_found" };
  if (row.invite.cancelledAt) return { status: "cancelled" };
  if (row.invite.expiresAt.getTime() <= now.getTime()) return { status: "expired" };

  const rows = await db
    .select({ name: places.name, status: places.status })
    .from(places)
    .where(and(eq(places.listId, row.invite.listId), isNull(places.deletedAt)))
    .orderBy(desc(places.createdAt));
  return {
    status: "valid",
    inviteId: row.invite.id,
    listId: row.invite.listId,
    listName: row.listName,
    inviterName: row.inviterName,
    placeCount: rows.length,
    doneCount: rows.filter((r) => r.status === "done").length,
    samplePlaces: rows.slice(0, 3).map((r) => r.name),
    permissions: row.listPermissions,
  };
}

const INVITE_ERRORS: Record<Exclude<InviteStatus, "valid">, string> = {
  expired: "این لینک منقضی شده. از دوستت بخواه لینک جدید بفرسته",
  cancelled: "این لینک لغو شده. از دوستت بخواه لینک جدید بفرسته",
  not_found: "این لینک درست نیست",
};

/** Makes the person a member. Joining a list you are already in does nothing. */
/** `joined` is false when the person was already in the list (creator included); re-entry still succeeds. */
export async function acceptInvite(
  db: Db,
  userId: string,
  token: string,
  now = new Date(),
): Promise<{ listId: string; joined: boolean }> {
  const preview = await loadInvitePreview(db, token, now);
  if (preview.status !== "valid" || !preview.listId) {
    throw new DomainError(preview.status === "expired" ? "expired" : "not_found", INVITE_ERRORS[preview.status as Exclude<InviteStatus, "valid">]);
  }
  const inserted = await db
    .insert(memberships)
    .values({ listId: preview.listId, userId, role: "member", joinedAt: now })
    .onConflictDoNothing()
    .returning({ userId: memberships.userId });
  if (inserted.length && preview.inviteId) {
    recordEvent({ type: "invite_accepted", userId, listId: preview.listId, props: { inviteId: preview.inviteId } }, now);
  }
  return { listId: preview.listId, joined: inserted.length > 0 };
}

export async function countActiveInvites(db: Db, listId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(invites)
    .where(and(eq(invites.listId, listId), isNull(invites.cancelledAt), gt(invites.expiresAt, now)));
  return row.n;
}
