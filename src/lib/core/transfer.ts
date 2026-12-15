import { createHash } from "node:crypto";
import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import {
  inboxItems, instagramOrigins, lists, listTypes, memberships, places,
  transferReceipts, visits, wants, wantIntents,
} from "../db/schema";
import type { Db } from "../db/types";
import { maxSelection } from "../inbox-contract";
import { DomainError } from "./errors";
import { inboxAccess, requireInbox } from "./inbox";
import { can, listsForUser, requireMember, requirePermission } from "./lists";
import { automaticWant, wantsActive } from "./wants";

export const transferInput = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(maxSelection).readonly(),
  from: z.enum(["inbox", "place"]),
  to: z.uuid(),
  mode: z.enum(["copy", "move"]),
}).refine(({ from, ids }) => new Set(ids).size === ids.length && (from === "inbox" || ids.length === 1));
type Entry = (typeof transferReceipts.$inferSelect)["entries"][number];
const changed = () => new DomainError("conflict", "جا تغییر کرده. صفحه رو تازه کن.");
const expiry = 60_000;

export async function destinations(db: Db, owner: string, except?: string) {
  await requireInbox(db, owner);
  const rows = await listsForUser(db, owner);
  const result = [];
  for (const [index, row] of rows.entries()) {
    if (row.id === except) continue;
    const access = await requireMember(db, row.id, owner);
    if (can(access, "add")) result.push({ id: row.id, name: row.name, count: row.memberCount, undo: can(access, "delete"), index });
  }
  return result;
}

export async function originsFor(db: Db, owner: string, listId: string) {
  if (!await inboxAccess(db, owner)) return null;
  await requireMember(db, listId, owner);
  const rows = await db.select({ id: places.id, url: instagramOrigins.url, cover: instagramOrigins.cover })
    .from(instagramOrigins).innerJoin(places, eq(places.id, instagramOrigins.placeId))
    .where(and(eq(places.listId, listId), isNull(places.deletedAt)));
  return new Map(rows.map(({id, ...origin}) => [id, origin]));
}

async function lockList(tx: Db, id: string, actor: string) {
  await tx.select({ id: lists.id }).from(lists).where(eq(lists.id, id)).for("no key update");
  await tx.select({ id: memberships.userId }).from(memberships)
    .where(and(eq(memberships.listId, id), eq(memberships.userId, actor))).for("share");
}

async function lockTransferLists(tx: Db, actor: string, ids: string[], to?: string) {
  const sources = ids.length ? await tx.select({ id: places.listId }).from(places).where(inArray(places.id, ids)) : [];
  const involved = new Set(sources.map((list) => list.id));
  if (to) involved.add(to);
  for (const id of [...involved].sort()) await lockList(tx, id, actor);
}

type Identity = Pick<typeof places.$inferSelect, "name" | "city" | "address" | "lat" | "lng">;
function rejectDuplicate(existing: Identity[], p: Identity) {
  if (existing.some((other) => other.name === p.name && other.lat === p.lat && other.lng === p.lng &&
    (p.lat != null || (other.city === p.city && other.address === p.address)))) {
    throw new DomainError("conflict", "این جا از قبل توی لیست هست.");
  }
}

async function fingerprint(tx: Db, place: typeof places.$inferSelect) {
  const filter = eq(wants.placeId, place.id);
  const choices = await tx.select().from(wants).where(filter).orderBy(wants.userId);
  const intents = await tx.select().from(wantIntents).where(eq(wantIntents.placeId, place.id)).orderBy(wantIntents.userId);
  const history = await tx.select().from(visits).where(eq(visits.placeId, place.id)).orderBy(visits.id);
  return createHash("sha256").update(JSON.stringify([place, choices, intents, history])).digest("hex");
}

async function source(tx: Db, actor: string, { id, from }: NonNullable<Entry["moved"]>, move: boolean, now: Date) {
  if (from === "inbox") {
    const [item] = await tx.select().from(inboxItems).where(and(eq(inboxItems.owner, actor),
      eq(inboxItems.id, id), isNull(inboxItems.removedAt))).for("update");
    if (!item?.venue) throw changed();
    if (move) await tx.update(inboxItems).set({ removedAt: now }).where(eq(inboxItems.id, id));
    const { kind, ...venue } = item.venue;
    const type = kind && { cafe: "کافه", restaurant: "رستوران", sight: "دیدنی" }[kind];
    return { venue, type, origin: { url: item.url, cover: item.cover } };
  }
  const [place] = await tx.select().from(places).where(and(eq(places.id, id), isNull(places.deletedAt),
    inArray(places.listId, tx.select({ id: memberships.listId }).from(memberships)
      .innerJoin(lists, eq(lists.id, memberships.listId))
      .where(and(eq(memberships.userId, actor), isNull(lists.deletedAt)))))).for("update");
  if (!place) throw changed();
  if (move) {
    await requirePermission(tx, place.listId, actor, "delete");
    const [visit] = await tx.select({ id: visits.id }).from(visits).where(eq(visits.placeId, id)).limit(1);
    if (visit || place.status === "done") throw new DomainError("conflict", "این جا سابقه‌ی بازدید داره. کپی کن.");
    await tx.update(places).set({ deletedAt: now }).where(eq(places.id, id));
  }
  const [type] = place.typeId ? await tx.select().from(listTypes).where(eq(listTypes.id, place.typeId)) : [];
  const [origin] = await tx.select().from(instagramOrigins).where(eq(instagramOrigins.placeId, id));
  const { name, city, address, lat, lng, sourceUrl } = place;
  return { venue: { name, city, address, lat, lng, sourceUrl }, type: type?.name, origin, list: place.listId };
}

export async function organize(db: Db, actor: string, input: z.infer<typeof transferInput>) {
  const { ids, from, to, mode } = input;
  return db.transaction(async (tx) => {
    await requireInbox(tx, actor);
    await wantsActive(tx);
    await lockTransferLists(tx, actor, from === "place" ? [...ids] : [], to);
    const target = await requirePermission(tx, to, actor, "add");
    const types = await tx.select().from(listTypes).where(eq(listTypes.listId, to));
    const existing = await tx.select({ name: places.name, lat: places.lat, lng: places.lng,
      city: places.city, address: places.address }).from(places)
      .where(and(eq(places.listId, to), isNull(places.deletedAt)));
    const now = new Date();
    const entries: Entry[] = [];
    for (const id of [...ids].sort()) {
      const ref = { from, id };
      const item = await source(tx, actor, ref, mode === "move", now);
      if ("list" in item && item.list === to) throw changed();
      const p = item.venue;
      rejectDuplicate(existing, p);
      existing.push(p);
      const typeId = types.find((type) => type.name === item.type)?.id;
      const [added] = await tx.insert(places).values({ ...p, typeId, listId: to, createdBy: actor }).returning();
      if (item.origin) await tx.insert(instagramOrigins).values({ placeId: added.id, url: item.origin.url, cover: item.origin.cover });
      await automaticWant(tx, actor, added.id, false);
      entries.push({ added: added.id, fingerprint: await fingerprint(tx, added), moved: mode === "move" ? ref : null });
    }
    await tx.delete(transferReceipts).where(lt(transferReceipts.createdAt, new Date(now.getTime() - expiry)));
    if (!can(target, "delete")) return null;
    const [receipt] = await tx.insert(transferReceipts).values({ owner: actor, entries, createdAt: now }).returning();
    return receipt.id;
  });
}

export async function undoTransfer(db: Db, actor: string, id: string) {
  await db.transaction(async (tx) => {
    await requireInbox(tx, actor);
    await wantsActive(tx);
    const [receipt] = await tx.delete(transferReceipts).where(and(eq(transferReceipts.id, id),
      eq(transferReceipts.owner, actor), gt(transferReceipts.createdAt, new Date(Date.now() - expiry)))).returning();
    if (!receipt) throw changed();
    await lockTransferLists(tx, actor, receipt.entries.flatMap(({ added, moved }) =>
      moved?.from === "place" ? [added, moved.id] : [added]));
    for (const { added, fingerprint: expected, moved } of receipt.entries) {
      const [place] = await tx.select().from(places).where(eq(places.id, added)).for("update");
      if (!place || place.createdBy !== actor || await fingerprint(tx, place) !== expected) throw changed();
      await requirePermission(tx, place.listId, actor, "delete");
      if (moved?.from === "place") {
        const [old] = await tx.select().from(places).where(eq(places.id, moved.id)).for("update");
        if (old?.deletedAt?.getTime() !== receipt.createdAt.getTime()) throw changed();
        await requirePermission(tx, old.listId, actor, "delete");
        rejectDuplicate(await tx.select().from(places).where(and(eq(places.listId, old.listId), isNull(places.deletedAt))), old);
        await tx.update(places).set({ deletedAt: null }).where(eq(places.id, moved.id));
      } else if (moved) {
        const rows = await tx.update(inboxItems).set({ removedAt: null }).where(and(
          eq(inboxItems.id, moved.id), eq(inboxItems.owner, actor), eq(inboxItems.removedAt, receipt.createdAt)
        )).returning();
        if (!rows.length) throw changed();
      }
    }
    await tx.delete(places).where(inArray(places.id, receipt.entries.map((entry) => entry.added)));
  });
}
