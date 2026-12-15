import { createHash, createHmac, randomBytes } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { InboxVenue } from "../inbox-contract";
import { inboxCode, pairingMinutes, venueInput } from "../inbox-contract";
import { inboxItems, inboxMembers, inboxPairingCutoffs, inboxPilot } from "../db/schema";
import type { Db } from "../db/types";
import { automaticTerm, categoryHint, rankedVenue, type CategoryHint } from "../inbox-ranking";
import { suggestVenue } from "../instagram-venue";
import { DomainError } from "./errors";
import { distanceKm, type LatLng } from "./geo";
import type { PlaceSearch } from "./search";

const ttl = pairingMinutes * 60_000;
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const denied = () => new DomainError("forbidden", "ورودی در دسترس نیست.");
const disconnected = { sender: null, linkedAt: null, code: null, issuedAt: null };

// Operator operations only. Never expose through an action.
export async function setPilot(db: Db, enabled: boolean) {
  await db.transaction(async (tx) => {
    await tx.insert(inboxPilot).values({ id: 1, enabled })
      .onConflictDoUpdate({ target: inboxPilot.id, set: { enabled } });
    if (!enabled) await tx.update(inboxMembers).set(disconnected);
  });
}

export async function invite(db: Db, owner: string, active: boolean) {
  if (active) await db.insert(inboxMembers).values({ owner }).onConflictDoNothing();
  else await db.delete(inboxMembers).where(eq(inboxMembers.owner, owner));
}

export async function pilotConfigured(db: Db) {
  return !!(await db.select().from(inboxPilot).limit(1))[0];
}

export async function inboxAccess(db: Db, owner: string) {
  const [row] = await db.select({ linked: sql<boolean>`${inboxMembers.sender} is not null` })
    .from(inboxMembers).innerJoin(inboxPilot, eq(inboxPilot.enabled, true))
    .where(eq(inboxMembers.owner, owner)).for("share");
  return row ?? null;
}

export async function requireInbox(db: Db, owner: string) {
  const access = await inboxAccess(db, owner);
  if (!access) throw denied();
  return access;
}

export async function beginPairing(db: Db, owner: string) {
  const code = "BBI-" + randomBytes(16).toString("base64url");
  const [updated] = await db.update(inboxMembers).set({ code: digest(code), issuedAt: new Date() })
    .where(and(eq(inboxMembers.owner, owner), isNull(inboxMembers.sender),
      sql`exists (select 1 from ${inboxPilot} where enabled for share)`)).returning({ owner: inboxMembers.owner });
  if (!updated) throw denied();
  return code;
}

export async function disconnect(db: Db, owner: string) {
  await db.update(inboxMembers).set(disconnected).where(eq(inboxMembers.owner, owner));
}

export type Delivery = {
  key: string;
  sender: string;
  timestamp: number;
  text: string;
  attachments: { title: string; url: string }[];
};

export function canonicalPost(value: string) {
  const match = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([\w-]{1,64})\/?(?:[?#].*)?$/.exec(value);
  return match ? "https://www.instagram.com/" + match[1] + "/" + match[2] + "/" : null;
}

// Called after the route has authenticated the exact bytes and checked the account.
// Neither raw sender IDs nor message text are written to the database.
export async function deliver(db: Db, service: { account: string; secret: string }, item: Delivery) {
  const now = Date.now();
  if (item.timestamp < now - ttl || item.timestamp > now + 30_000) return [];
  const sender = createHmac("sha256", service.secret).update(JSON.stringify([service.account, item.sender])).digest("hex");
  return db.transaction(async (tx) => {
    const [pilot] = await tx.select().from(inboxPilot).where(eq(inboxPilot.enabled, true)).for("share");
    if (!pilot) return [];
    if (inboxCode.test(item.text)) {
      // Serialize even simultaneous redemptions of different codes by one sender.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${sender}))`);
      const [existing] = await tx.select().from(inboxMembers).where(eq(inboxMembers.sender, sender));
      // Check after the binding lookup. A committed disconnect removes the binding
      // and publishes its cutoff atomically, including revocation by operator SQL.
      await tx.delete(inboxPairingCutoffs).where(lt(inboxPairingCutoffs.cutoff, new Date(now - ttl)));
      const [stale] = await tx.select().from(inboxPairingCutoffs).where(and(
        eq(inboxPairingCutoffs.key, digest(sender)),
        sql`${inboxPairingCutoffs.cutoff} >= ${new Date(item.timestamp).toISOString()}::timestamptz`,
      ));
      if (existing || stale) {
        // A retry after disconnect must never bind a previously rejected code.
        await tx.update(inboxMembers).set({ code: null, issuedAt: null }).where(eq(inboxMembers.code, digest(item.text)));
        return [];
      }
      await tx.update(inboxMembers).set({ code: null, issuedAt: null, sender, linkedAt: new Date(item.timestamp) })
        .where(and(eq(inboxMembers.code, digest(item.text)), isNull(inboxMembers.sender),
          gt(inboxMembers.issuedAt, new Date(now - ttl)),
          sql`${inboxMembers.issuedAt} <= ${new Date(item.timestamp).toISOString()}::timestamptz`));
      return [];
    }
    const [member] = await tx.select().from(inboxMembers).where(and(eq(inboxMembers.sender, sender),
      lt(inboxMembers.linkedAt, new Date(item.timestamp)))).for("share");
    if (!member || !item.attachments.length) return [];
    await tx.delete(inboxItems).where(and(eq(inboxItems.owner, member.owner),
      lt(inboxItems.removedAt, new Date(now - 2 * ttl))));
    const rows = item.attachments.map(({ title, url }, i) => ({
      owner: member.owner, delivery: digest(JSON.stringify([sender, item.key, i])),
      url: canonicalPost(url), query: suggestVenue({ caption: title }), categoryHint: categoryHint(null, title),
    }));
    return tx.insert(inboxItems).values(rows).onConflictDoNothing()
      .returning({ id: inboxItems.id, owner: inboxItems.owner, query: inboxItems.query, url: inboxItems.url,
        categoryHint: inboxItems.categoryHint });
  });
}

const visible = (owner: string) => and(eq(inboxItems.owner, owner), isNull(inboxItems.removedAt));
export async function readInbox(db: Db, owner: string, watchMetadata = false) {
  return db.transaction(async (tx) => {
    await requireInbox(tx, owner);
    return tx.select({ id: inboxItems.id, url: inboxItems.url, query: inboxItems.query,
      cover: inboxItems.cover, venue: inboxItems.venue, createdAt: inboxItems.createdAt,
      pending: sql<boolean>`${inboxItems.venue} is null and (
        (${inboxItems.query} <> '' and ${inboxItems.createdAt} > now() - interval '30 seconds')
        or (${watchMetadata}::boolean and ${inboxItems.url} is not null and (
          (${inboxItems.previewAttempt} is null and ${inboxItems.createdAt} > now() - interval '2 minutes')
          or ${inboxItems.previewAttempt} > now() - interval '60 seconds'
        ))
      )`,
    })
      .from(inboxItems).where(visible(owner)).orderBy(desc(inboxItems.createdAt), desc(inboxItems.id));
  });
}

export async function updateInbox(db: Db, owner: string, id: string, venue: InboxVenue | null) {
  await db.transaction(async (tx) => {
    await requireInbox(tx, owner);
    const [updated] = await tx.update(inboxItems).set(venue ? { venue } : {
      removedAt: new Date(), url: null, query: "", venue: null, cover: null, categoryHint: null,
    }).where(and(visible(owner), eq(inboxItems.id, id))).returning({ id: inboxItems.id });
    if (!updated) throw denied();
  });
}

// Recheck after each external wait. No transaction spans a provider call.
async function canEnrich(db: Db, item: { owner: string; id: string }) {
  const [active] = await db.select({ id: inboxItems.id }).from(inboxItems)
    .innerJoin(inboxMembers, eq(inboxMembers.owner, inboxItems.owner))
    .innerJoin(inboxPilot, eq(inboxPilot.enabled, true))
    .where(and(visible(item.owner), eq(inboxItems.id, item.id),
      isNull(inboxItems.venue), isNotNull(inboxMembers.sender)));
  return !!active;
}

// A slow or unavailable map can never lose the original share or overwrite a correction.
export async function matchVenue(
  db: Db, provider: PlaceSearch, item: { id: string; owner: string; query: string; categoryHint: CategoryHint },
  location?: LatLng | null,
) {
  const term = automaticTerm(item.query, item.categoryHint);
  if (!term || !(await canEnrich(db, item))) return;
  const results = await provider.search(item.query, { limit: 8 });
  // A neighborhood tag can exclude other cities, never supply a pin.
  // Leave a wide margin for branches near the edge of a metro area.
  const candidates = location ? results.filter((r) => distanceKm(location, r) <= 100) : results;
  const match = rankedVenue(term, candidates);
  if (!match || (location && distanceKm(location, match) > 30)) return;
  const venue = venueInput.safeParse({ ...match, kind: match.suggestedKind });
  if (!venue.success) return;
  await db.transaction(async (tx) => {
    if (!(await inboxAccess(tx, item.owner))?.linked) return;
    await tx.update(inboxItems).set({ venue: venue.data }).where(and(visible(item.owner),
      eq(inboxItems.id, item.id), isNull(inboxItems.venue)));
  });
}

type Preview = { author?: string; page: string; caption: string; bio: string; location?: LatLng | null; cover?: string | null };

// Claim once under the same access lock as manual corrections.
// No database lock is held during BoxAPI or map requests.
export async function enrichShare(
  db: Db,
  provider: PlaceSearch,
  item: { id: string; owner: string },
  load: (url: string, active: () => Promise<boolean>) => Promise<Preview | null>,
  now = new Date(),
) {
  const { id, owner } = item;
  const target = and(visible(owner), eq(inboxItems.id, id));
  const row = await db.transaction(async (tx) => {
    if (!(await inboxAccess(tx, owner))?.linked) return;
    const [claimed] = await tx
      .update(inboxItems)
      .set({ previewAttempt: now })
      .where(and(target, isNull(inboxItems.previewAttempt), isNull(inboxItems.venue)))
      .returning({ query: inboxItems.query, url: inboxItems.url, categoryHint: inboxItems.categoryHint });
    return claimed;
  });
  if (!row) return;
  const preview = row.url ? await load(row.url, () => canEnrich(db, item)).catch(() => null) : null;
  let query = row.query;
  let hint = categoryHint(row.categoryHint, row.query);
  if (preview) {
    query = suggestVenue(preview, row.query);
    hint = categoryHint(hint, preview.page, preview.bio, preview.caption, query);
    const current = await db.transaction(async (tx) => {
      if (!(await inboxAccess(tx, owner))?.linked) return;
      const [updated] = await tx
        .update(inboxItems)
        .set({ cover: preview.cover, query, categoryHint: hint })
        .where(and(target, isNull(inboxItems.venue)))
        .returning({ id: inboxItems.id });
      return updated;
    });
    if (!current) return;
  }
  await matchVenue(db, provider, { id, owner, query, categoryHint: hint }, preview?.location);
}
