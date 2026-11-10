import { and, eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { emails, lists, memberships, places, users, wantIntents, wantLifecycle, wants } from "../db/schema";
import type { ProductEvent } from "../product-event";
import type { Db } from "../db/types";
import { withEventRecorder } from "./events";
import { acceptInvite, ensureInvite } from "./invites";
import { createList, removeMember, updatePermissions } from "./lists";
import { addPlace, deletePlace, listPlaces, restorePlace } from "./places";
import { pauseAt, withLegacyPriority, worldWithList } from "./test-helpers";
import { editVisit, markVisited, removeVisit, reopenPlace } from "./visits";
import { getWantState, listWantTokens, listWants, orderByWants, pickWeight, readMyWant, setWant, type WantRequest } from "./wants";

async function activate(db: Db) {
  const result = await db.execute(sql`select * from activate_member_wants()`);
  return z.object({ rows: z.array(z.object({ imported: z.number(), skipped_creator: z.number(), preserved: z.number(), already_completed: z.boolean() })) }).parse(result).rows[0];
}

async function fixture(active = true) {
  const w = await worldWithList();
  const invite = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, invite.token);
  const place = await withLegacyPriority(w.db, await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "جا" }), "high");
  if (active) await activate(w.db);
  const request: WantRequest = { ...await getWantState(w.db, w.ali, place.id), level: "ordinary", streamId: crypto.randomUUID(), sequence: 1 };
  return { ...w, place, request, invite };
}

describe("member wants", () => {
  it.each(["reopen", "visit"])("invalidates the old round during pause -> %s -> reactivate", async (operation) => {
    const w = await fixture();
    await setWant(w.db, w.ali, w.place.id, { ...w.request, level: "strong" });
    const sara = { ...w.request, ...await getWantState(w.db, w.sara, w.place.id), level: "strong" } satisfies WantRequest;
    await setWant(w.db, w.sara, w.place.id, sara);
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
    await w.db.update(wantLifecycle).set({ active: false }).where(eq(wantLifecycle.id, 1));
    const events: ProductEvent[] = [];
    await withEventRecorder((event) => events.push(event), () => operation === "reopen"
      ? reopenPlace(w.db, w.sara, w.place.id)
      : markVisited(w.db, w.sara, w.place.id, { visitedOn: "2026-11-11", goAgain: true }));
    expect(await w.db.select().from(wants)).toEqual([]);
    expect(await w.db.select().from(wantIntents)).toEqual([]);
    expect((await getWantState(w.db, w.ali, w.place.id)).placeGeneration).not.toBe(w.request.placeGeneration);
    expect(events.filter((event) => event.type === "want_changed")).toEqual([]);
    expect(await activate(w.db)).toMatchObject({ already_completed: true, imported: 0 });
    expect((await listPlaces(w.db, w.ali, w.listId))[0].want.score).toBe(0);
    for (const [actor, request] of [[w.ali, w.request], [w.sara, sara]] satisfies [string, WantRequest][]) {
      await expect(setWant(w.db, actor, w.place.id, { ...request, sequence: 2 })).rejects.toMatchObject({ code: "conflict" });
    }
  });

  it.each(["active", "paused"])("starts a new round for date-edit and visit-deletion done -> todo transitions (%s)", async (mode) => {
    for (const operation of ["date-edit", "delete-latest", "delete-last"]) {
      const w = await fixture();
      const earlier = operation === "delete-last" ? undefined
        : await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-09", goAgain: true });
      const old = { ...w.request, ...await getWantState(w.db, w.ali, w.place.id), level: "strong" } satisfies WantRequest;
      await setWant(w.db, w.ali, w.place.id, old);
      const latest = await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
      if (mode === "paused") await w.db.update(wantLifecycle).set({ active: false }).where(eq(wantLifecycle.id, 1));
      if (operation === "date-edit" && earlier) await editVisit(w.db, w.sara, earlier, { visitedOn: "2026-11-11", goAgain: true });
      else await removeVisit(w.db, w.sara, latest);
      expect((await w.db.select().from(places).where(eq(places.id, w.place.id)))[0].status).toBe("todo");
      const rows = await w.db.select().from(wants);
      if (mode === "paused") expect(rows).toEqual([]);
      else expect(rows).toMatchObject([{ userId: w.sara, level: "ordinary", source: "organic" }]);
      expect(await w.db.select().from(wantIntents)).toEqual([]);
      await activate(w.db);
      await expect(setWant(w.db, w.ali, w.place.id, { ...old, sequence: 2 })).rejects.toMatchObject({ code: "conflict" });
    }
  });

  it("keeps the additive release dormant, including add and go-again, then imports high as strong", async () => {
    const w = await fixture(false);
    await expect(setWant(w.db, w.ali, w.place.id, w.request)).rejects.toMatchObject({ code: "unavailable" });
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10", goAgain: true });
    expect(await w.db.select().from(wants)).toEqual([]);
    expect((await getWantState(w.db, w.ali, w.place.id)).placeGeneration).toBe(w.request.placeGeneration);
    expect((await w.db.select().from(wantLifecycle))[0]).toMatchObject({ active: false, convertedAt: null });
    expect(await activate(w.db)).toMatchObject({ imported: 1, already_completed: false });
    expect(await w.db.select().from(wants)).toMatchObject([{ userId: w.ali, level: "strong", source: "imported" }]);
  });

  it("allows only the actor's membership, independently of edit permission", async () => {
    const w = await fixture();
    await updatePermissions(w.db, w.ali, w.listId, { edit: "creator" });
    await expect(setWant(w.db, w.eve, w.place.id, w.request)).rejects.toMatchObject({ code: "not_found" });
    await expect(setWant(w.db, w.sara, w.place.id, w.request)).rejects.toMatchObject({ code: "conflict" });
    const request = { ...w.request, ...await getWantState(w.db, w.sara, w.place.id) };
    const forged = { ...request, userId: w.ali };
    await expect(setWant(w.db, w.sara, w.place.id, forged)).rejects.toMatchObject({ code: "invalid" });
    await setWant(w.db, w.sara, w.place.id, request);
    expect((await w.db.select().from(wants)).find((r) => r.userId === w.sara)?.level).toBe("ordinary");
  });

  it("deduplicates requests, ignores older deliveries, and emits only changed organic states with no notifications", async () => {
    const w = await fixture();
    const events: ProductEvent[] = [];
    const before = await w.db.select().from(emails);
    await withEventRecorder((e) => events.push(e), async () => {
      const newest = { ...w.request, level: "none", sequence: 3 } satisfies WantRequest;
      const result = await setWant(w.db, w.ali, w.place.id, newest);
      expect(await setWant(w.db, w.ali, w.place.id, newest)).toEqual({ changed: false, revision: result.revision });
      await setWant(w.db, w.ali, w.place.id, w.request);
      await setWant(w.db, w.ali, w.place.id, { ...newest, sequence: 4 });
    });
    expect(await w.db.select().from(wants)).toEqual([]);
    expect(events).toMatchObject([{ type: "want_changed", props: { placeId: w.place.id, level: "none" } }]);
    expect(await w.db.select().from(emails)).toEqual(before);
    expect((await w.db.select().from(wantIntents))[0]).toMatchObject({ sequence: 4, level: "none" });
    expect(await activate(w.db)).toMatchObject({ imported: 0, already_completed: true });
    expect(await w.db.select().from(wants)).toEqual([]);
  });

  it("rejects conflicting duplicates and stale competing streams instead of silently overwriting", async () => {
    const w = await fixture();
    await setWant(w.db, w.ali, w.place.id, w.request);
    await expect(setWant(w.db, w.ali, w.place.id, { ...w.request, level: "none" })).rejects.toMatchObject({ code: "conflict" });
    await expect(setWant(w.db, w.ali, w.place.id, { ...w.request, streamId: crypto.randomUUID(), level: "none" })).rejects.toMatchObject({ code: "conflict" });
    await setWant(w.db, w.ali, w.place.id, { ...w.request, ...await getWantState(w.db, w.ali, w.place.id), streamId: crypto.randomUUID(), level: "strong" });
    await expect(setWant(w.db, w.ali, w.place.id, { ...w.request, sequence: 20, level: "none" })).rejects.toMatchObject({ code: "conflict" });
  });

  it("orders duplicate and concurrent deliveries by the stream sequence", async () => {
    const w = await fixture();
    await Promise.all([
      setWant(w.db, w.ali, w.place.id, { ...w.request, level: "none", sequence: 3 }),
      setWant(w.db, w.ali, w.place.id, { ...w.request, level: "strong", sequence: 2 }),
      setWant(w.db, w.ali, w.place.id, { ...w.request, level: "none", sequence: 3 }),
    ]);
    expect(await w.db.select().from(wants)).toEqual([]);
  });

  it("adds an ordinary organic want atomically after activation and preserves add notifications", async () => {
    const w = await fixture();
    const events: ProductEvent[] = [];
    const place = await withEventRecorder((e) => events.push(e), () => addPlace(w.db, w.mailer, w.ali, w.listId, { name: "دیگه" }));
    expect(await w.db.select().from(wants).where(eq(wants.placeId, place.id))).toMatchObject([{ userId: w.ali, level: "ordinary", source: "organic" }]);
    expect((await w.db.select().from(emails)).length).toBeGreaterThan(1);
    expect(events.map((e) => e.type)).toEqual(["want_changed", "place_added"]);
    // A post-insert failure rolls back both the place and its automatic want.
    await w.db.execute(sql`CREATE FUNCTION reject_test_want() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`);
    await w.db.execute(sql`CREATE TRIGGER reject_test_want BEFORE INSERT ON wants FOR EACH ROW EXECUTE FUNCTION reject_test_want()`);
    await expect(addPlace(w.db, w.mailer, w.ali, w.listId, { name: "rollback" })).rejects.toThrow();
    expect(await w.db.select().from(places).where(eq(places.name, "rollback"))).toEqual([]);
  });

  it("cascades removal, starts a rejoin clean and rejects commands from the old membership", async () => {
    const w = await fixture();
    const old = { ...w.request, ...await getWantState(w.db, w.sara, w.place.id) };
    await setWant(w.db, w.sara, w.place.id, old);
    await removeMember(w.db, w.ali, w.listId, w.sara);
    expect(await w.db.select().from(wants).where(eq(wants.userId, w.sara))).toEqual([]);
    expect(await w.db.select().from(wantIntents).where(eq(wantIntents.userId, w.sara))).toEqual([]);
    await acceptInvite(w.db, w.sara, w.invite.token);
    await expect(setWant(w.db, w.sara, w.place.id, { ...old, sequence: 2 })).rejects.toMatchObject({ code: "conflict" });
    await activate(w.db);
    expect(await w.db.select().from(wants).where(eq(wants.userId, w.sara))).toEqual([]);
  });

  it("retains wants on done places, hides them, resets on reopen and rejects old-round commands", async () => {
    const w = await fixture();
    await setWant(w.db, w.sara, w.place.id, { ...w.request, ...await getWantState(w.db, w.sara, w.place.id) });
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
    expect(await w.db.select().from(wants)).toHaveLength(2);
    expect((await listPlaces(w.db, w.ali, w.listId, { status: "done" }))[0].want).toEqual({ members: [], score: 0, everyone: false });
    await expect(setWant(w.db, w.ali, w.place.id, w.request)).rejects.toMatchObject({ code: "conflict" });
    await reopenPlace(w.db, w.sara, w.place.id);
    expect(await w.db.select().from(wants)).toMatchObject([{ userId: w.sara, level: "ordinary", source: "organic" }]);
    await expect(setWant(w.db, w.ali, w.place.id, w.request)).rejects.toMatchObject({ code: "conflict" });
    const state = await getWantState(w.db, w.sara, w.place.id);
    await setWant(w.db, w.sara, w.place.id, { ...w.request, ...state, level: "strong" });
    await reopenPlace(w.db, w.sara, w.place.id);
    expect((await w.db.select().from(wants))[0].level).toBe("strong");
  });

  it("resets for the latest visit's go-again choice, but not a historical visit or identical edit", async () => {
    const w = await fixture();
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10", goAgain: true });
    expect((await w.db.select().from(wants))[0].level).toBe("ordinary");
    await setWant(w.db, w.ali, w.place.id, { ...w.request, ...await getWantState(w.db, w.ali, w.place.id), level: "strong" });
    const historical = await markVisited(w.db, w.sara, w.place.id, { visitedOn: "2026-11-09", goAgain: true });
    await editVisit(w.db, w.sara, historical, { visitedOn: "2026-11-09", goAgain: true });
    expect(await w.db.select().from(wants)).toMatchObject([{ userId: w.ali, level: "strong" }]);
    const visit = await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-11" });
    await editVisit(w.db, w.sara, visit, { visitedOn: "2026-11-11", goAgain: true });
    expect(await w.db.select().from(wants)).toMatchObject([{ userId: w.sara, level: "ordinary" }]);
  });

  it("reads current members, weighted score and everyone, recalculating after member changes", async () => {
    const w = await fixture();
    await setWant(w.db, w.sara, w.place.id, { ...w.request, ...await getWantState(w.db, w.sara, w.place.id) });
    let summary = (await listWants(w.db, w.ali, w.listId)).byPlace.get(w.place.id);
    expect(summary).toMatchObject({ score: 3, everyone: true });
    expect(summary?.members.map((m) => m.userId).sort()).toEqual([w.ali, w.sara].sort());
    await removeMember(w.db, w.sara, w.listId, w.sara);
    summary = (await listWants(w.db, w.ali, w.listId)).byPlace.get(w.place.id);
    expect(summary).toMatchObject({ score: 2, everyone: false });
    await ensureInvite(w.db, w.ali, w.listId); // an invite is not another member
    expect((await listWants(w.db, w.ali, w.listId)).memberCount).toBe(1);
  });

  it("uses a fixed number of read queries as the number of places grows", async () => {
    const w = await fixture();
    let selects = 0;
    const measured = pauseAt(w.db, (kind) => { if (kind === "select") selects += 1; return false; });
    await listWants(measured.db, w.ali, w.listId);
    const before = selects;
    for (let i = 0; i < 10; i += 1) await addPlace(w.db, w.mailer, w.ali, w.listId, { name: `place ${i}` });
    selects = 0;
    expect((await listWants(measured.db, w.ali, w.listId)).byPlace.size).toBe(11);
    expect(selects).toBe(before);
    expect(selects).toBe(3);
  });

  it("converts only active scope/current creators, preserves organic rows and tombstones, emits nothing", async () => {
    const w = await fixture(false);
    const low = await withLegacyPriority(w.db, await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کم" }), "low");
    const organic = await withLegacyPriority(w.db, await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "organic" }), "high");
    const tombstone = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "cleared" });
    await w.db.insert(wants).values({ placeId: organic.id, listId: w.listId, userId: w.ali, level: "ordinary", source: "organic" });
    await w.db.insert(wantIntents).values({ placeId: tombstone.id, listId: w.listId, userId: w.ali, streamId: crypto.randomUUID(), sequence: 1, revision: 1, level: "none" });
    const removed = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "removed creator" });
    const removedAgain = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "same removed creator" });
    await removeMember(w.db, w.ali, w.listId, w.sara);
    const deleted = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "deleted" });
    await deletePlace(w.db, w.ali, deleted.id);
    const inactiveList = await createList(w.db, w.ali, { name: "inactive" });
    await addPlace(w.db, w.mailer, w.ali, inactiveList, { name: "inactive" });
    await w.db.update(lists).set({ deletedAt: new Date() }).where(eq(lists.id, inactiveList));
    const beforeEmails = await w.db.select().from(emails);
    const events: ProductEvent[] = [];
    const result = await withEventRecorder((e) => events.push(e), () => activate(w.db));
    expect(result).toEqual({ imported: 2, skipped_creator: 2, preserved: 2, already_completed: false });
    expect(await w.db.select().from(wants).where(eq(wants.placeId, low.id))).toMatchObject([{ level: "ordinary", source: "imported" }]);
    expect(await w.db.select().from(wants).where(eq(wants.placeId, organic.id))).toMatchObject([{ level: "ordinary", source: "organic" }]);
    expect(await w.db.select().from(wants).where(eq(wants.placeId, removed.id))).toEqual([]);
    expect(await w.db.select().from(wants).where(eq(wants.placeId, removedAgain.id))).toEqual([]);
    await restorePlace(w.db, w.ali, deleted.id);
    await acceptInvite(w.db, w.sara, w.invite.token);
    await activate(w.db);
    expect(await w.db.select().from(wants).where(eq(wants.placeId, deleted.id))).toEqual([]);
    expect(await w.db.select().from(wants).where(eq(wants.placeId, removed.id))).toEqual([]);
    expect(events).toEqual([]);
    expect(await w.db.select().from(emails)).toEqual(beforeEmails);
  });

  it("keeps completion through pause/reactivation and clears imported creator wants on leave/rejoin", async () => {
    const w = await fixture(false);
    const memberPlace = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "member" });
    await activate(w.db);
    await removeMember(w.db, w.sara, w.listId, w.sara);
    await acceptInvite(w.db, w.sara, w.invite.token);
    await w.db.update(wantLifecycle).set({ active: false }).where(eq(wantLifecycle.id, 1));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "during rollback" });
    expect(await activate(w.db)).toMatchObject({ already_completed: true, imported: 0 });
    expect(await w.db.select().from(wants).where(eq(wants.placeId, memberPlace.id))).toEqual([]);
    expect(await w.db.select().from(wants)).toHaveLength(1);
  });

  it("rolls back conversion completion and activation on failure so an authorized retry can finish", async () => {
    const w = await fixture(false);
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
    await w.db.execute(sql`CREATE FUNCTION reject_conversion() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`);
    await w.db.execute(sql`CREATE TRIGGER reject_conversion BEFORE INSERT ON wants FOR EACH ROW EXECUTE FUNCTION reject_conversion()`);
    await expect(activate(w.db)).rejects.toThrow();
    expect((await w.db.select().from(wantLifecycle))[0]).toMatchObject({ active: false, convertedAt: null });
    expect(await w.db.select().from(wants)).toEqual([]);
    await w.db.execute(sql`DROP TRIGGER reject_conversion ON wants`);
    expect(await activate(w.db)).toMatchObject({ imported: 1, already_completed: false });
    // Done places are imported and retained, but never counted or returned as wanting.
    expect(await w.db.select().from(wants)).toMatchObject([{ level: "strong", source: "imported" }]);
    expect((await listWants(w.db, w.ali, w.listId)).byPlace.size).toBe(0);
  });

  it("cascades physical place, list and account deletion without orphan wants or cursors", async () => {
    const w = await fixture();
    await setWant(w.db, w.sara, w.place.id, { ...w.request, ...await getWantState(w.db, w.sara, w.place.id) });
    await w.db.delete(users).where(eq(users.id, w.sara));
    expect(await w.db.select().from(wants).where(eq(wants.userId, w.sara))).toEqual([]);
    expect(await w.db.select().from(wantIntents).where(eq(wantIntents.userId, w.sara))).toEqual([]);
    await w.db.delete(places).where(eq(places.id, w.place.id));
    expect(await w.db.select().from(wants)).toEqual([]);
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "another" });
    await w.db.delete(lists).where(eq(lists.id, w.listId));
    expect(await w.db.select().from(wants)).toEqual([]);
    expect(await w.db.select().from(wantIntents)).toEqual([]);
    expect(await w.db.select().from(memberships).where(and(eq(memberships.listId, w.listId), eq(memberships.userId, w.ali)))).toEqual([]);
  });

  it("rejects place/list mismatches in both tables even for a member of both lists", async () => {
    const w = await fixture();
    const other = await createList(w.db, w.ali, { name: "other" });
    const row = { placeId: w.place.id, listId: other, userId: w.ali };
    // Both users belong to both lists: assert the composite FK, not a membership/PK error.
    await w.db.insert(memberships).values({ listId: other, userId: w.sara });
    await expect(w.db.insert(wants).values({ ...row, userId: w.sara, level: "ordinary", source: "organic" })).rejects.toMatchObject({ cause: { constraint: "wants_place_list_fk" } });
    await expect(w.db.insert(wantIntents).values({ ...row, streamId: crypto.randomUUID(), sequence: 1, revision: 1, level: "none" })).rejects.toMatchObject({ cause: { constraint: "want_intents_place_list_fk" } });
    await expect(w.db.update(places).set({ listId: other }).where(eq(places.id, w.place.id))).rejects.toMatchObject({ cause: { code: "23503" } });
    expect((await w.db.select().from(places).where(eq(places.id, w.place.id)))[0].listId).toBe(w.listId);
    await w.db.insert(wantIntents).values({ ...row, listId: w.listId, streamId: crypto.randomUUID(), sequence: 1, revision: 1, level: "strong" });
    await w.db.delete(places).where(eq(places.id, w.place.id));
    expect(await w.db.select().from(wants)).toEqual([]);
    expect(await w.db.select().from(wantIntents)).toEqual([]);
  });
});

describe("want ordering (unwired until #240)", () => {
  const card = (id: string, score: number, everyone = false, date = "2026-11-10") => ({ id, createdAt: new Date(date), want: { members: [], score, everyone } });
  it("orders everyone, score, newest, then id without mutating the input", () => {
    const cards = [card("z", 4), card("b", 2, true), card("a", 2, true), card("new", 2, false, "2026-11-11")];
    expect(orderByWants(cards, 3).map((c) => c.id)).toEqual(["a", "b", "z", "new"]);
    expect(cards[0].id).toBe("z");
    expect(orderByWants([card("old", 1), card("new", 1, false, "2026-11-11")], 2).map((c) => c.id)).toEqual(["new", "old"]);
  });
  it("in a solo list orders strong then newest; ordinary has no advantage over none", () => {
    const cards = [card("ordinary", 1), card("none", 0, false, "2026-11-11"), card("strong", 2, false, "2026-11-01")];
    expect(orderByWants(cards, 1).map((c) => c.id)).toEqual(["strong", "none", "ordinary"]);
    expect(orderByWants(cards, 2).map((c) => c.id)).toEqual(["strong", "ordinary", "none"]);
  });
});

describe("#240 read helpers", () => {
  it("gives the actor's command tokens per place and their own level, members only", async () => {
    const w = await fixture();
    const tokens = await listWantTokens(w.db, w.sara, w.listId);
    expect(tokens.active).toBe(true);
    expect(tokens.places.get(w.place.id)).toMatchObject({ revision: 0, placeGeneration: w.request.placeGeneration });
    const sara = { ...await getWantState(w.db, w.sara, w.place.id), level: "strong", streamId: crypto.randomUUID(), sequence: 1 } satisfies WantRequest;
    expect(tokens.membershipGeneration).toBe(sara.membershipGeneration);
    await setWant(w.db, w.sara, w.place.id, sara);
    expect(await readMyWant(w.db, w.sara, w.place.id)).toMatchObject({ active: true, open: true, level: "strong", revision: 1 });
    expect((await listWantTokens(w.db, w.sara, w.listId)).places.get(w.place.id)?.revision).toBe(1);
    await expect(readMyWant(w.db, w.eve, w.place.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(listWantTokens(w.db, w.eve, w.listId)).rejects.toMatchObject({ code: "not_found" });
  });

  it("reports inactive before activation and hides wants on a visited place", async () => {
    const w = await fixture(false);
    expect((await listWantTokens(w.db, w.ali, w.listId)).active).toBe(false);
    expect(await readMyWant(w.db, w.ali, w.place.id)).toMatchObject({ active: false, level: "none" });
    await activate(w.db);
    expect(await readMyWant(w.db, w.ali, w.place.id)).toMatchObject({ active: true, level: "strong" }); // imported high
    await markVisited(w.db, w.ali, w.place.id, { visitedOn: "2026-11-10" });
    expect(await readMyWant(w.db, w.ali, w.place.id)).toMatchObject({ open: false, level: "none" });
  });

  it("weights pick-one with a positive base", () => {
    expect([0, 1, 2, 3, 4].map((score) => pickWeight({ score }))).toEqual([1, 2, 3, 4, 5]);
  });
});