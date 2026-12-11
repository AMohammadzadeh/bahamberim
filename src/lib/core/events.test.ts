import { recordInteraction } from "./interactions";
import { productEventSchema } from "../product-event";
import { readFile } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import { events, lists, users } from "../db/schema";
import { createEventRecorder, recordEvent, withEventRecorder } from "./events";
import { createList } from "./lists";
import { newWorld } from "./test-helpers";
import { acceptInvite, ensureInvite, getInvitePreview } from "./invites";
import { addPlace } from "./places";
import { pickForList } from "./pick";
import { markVisited } from "./visits";

afterEach(() => { vi.restoreAllMocks(); });

it("records a successful list creation after the response without storing the list name", async () => {
  const w = await newWorld();
  const jobs: (() => Promise<void>)[] = [];
  const record = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  const listId = await withEventRecorder(record, () => createList(w.db, w.ali, { name: "Private name" }));
  expect(await w.db.select().from(events)).toEqual([]);
  for (const job of jobs) await job();
  expect(await w.db.select().from(events)).toMatchObject([
    { type: "list_created", userId: w.ali, listId, props: {} },
  ]);
  expect(JSON.stringify(await w.db.select().from(events))).not.toContain("Private name");
});

it("keeps attribution on signed-in events and records one anonymous landing per session", async () => {
  const w = await newWorld();
  const jobs: (() => Promise<void>)[] = [];
  const context = {
    id: crypto.randomUUID(), visitorId: crypto.randomUUID(), startedAt: Date.now(),
    acquisition: { source: "instagram", medium: "paid_social", campaign: "autumn", referrerHost: null, landingPath: "/" },
  } satisfies Parameters<typeof createEventRecorder>[0]["context"];
  const recorder = createEventRecorder({ db: async () => w.db, context, defer: (job) => { jobs.push(job); } });
  const listId = await withEventRecorder(recorder, async () => {
    recordEvent({ type: "session_started", userId: null, listId: null, props: {} });
    recordEvent({ type: "session_started", userId: null, listId: null, props: {} });
    return createList(w.db, w.ali, { name: "Private" });
  });
  for (const job of jobs) await job();
  const rows = await w.db.select().from(events);
  expect(rows).toMatchObject([
    { type: "session_started", userId: null, listId: null, visitorId: context.visitorId, sessionId: context.id, acquisition: context.acquisition },
    { type: "list_created", userId: w.ali, listId, visitorId: context.visitorId, sessionId: context.id, acquisition: context.acquisition },
  ]);
});

it("does not count rejected list, invite, join, place, pick or visit actions", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Private" });
  const place = await addPlace(w.db, w.mailer, w.ali, listId, { name: "Place" });
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  await withEventRecorder(recorder, async () => {
    await expect(createList(w.db, w.ali, { name: "" })).rejects.toMatchObject({ code: "invalid" });
    await expect(ensureInvite(w.db, w.eve, listId)).rejects.toMatchObject({ code: "not_found" });
    expect(await getInvitePreview(w.db, "not-a-link")).toEqual({ status: "not_found" });
    await expect(acceptInvite(w.db, w.sara, "not-a-link")).rejects.toMatchObject({ code: "not_found" });
    await expect(addPlace(w.db, w.mailer, w.eve, listId, { name: "No" })).rejects.toMatchObject({ code: "not_found" });
    await expect(pickForList(w.db, w.eve, listId)).rejects.toMatchObject({ code: "not_found" });
    await expect(markVisited(w.db, w.eve, place.id, { visitedOn: "2026-11-06" })).rejects.toMatchObject({ code: "not_found" });
  });
  for (const job of jobs) await job();
  expect(await w.db.select().from(events)).toEqual([]);
});

it("keeps the saved list usable when event storage and scheduling fail", async () => {
  const w = await newWorld();
  const logged = vi.spyOn(console, "log").mockImplementation(() => {});
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => { throw new Error("private connection data"); }, context: null, defer: (job) => { jobs.push(job); } });
  const listId = await withEventRecorder(recorder, () => createList(w.db, w.ali, { name: "Saved" }));
  for (const job of jobs) await job();
  expect(await w.db.select({ name: lists.name }).from(lists).where(eq(lists.id, listId))).toEqual([{ name: "Saved" }]);
  await expect(withEventRecorder(() => { throw new Error("scheduler failed"); }, () => createList(w.db, w.ali, { name: "Also saved" }))).resolves.toEqual(expect.any(String));
  const records = logged.mock.calls.map(([line]) => JSON.parse(String(line)));
  expect(records).toEqual([
    { level: "error", time: expect.any(String), message: "product event write failed", requestId: null, route: null, fields: { type: "list_created" } },
    { level: "error", time: expect.any(String), message: "product event scheduling failed", requestId: null, route: null, fields: { type: "list_created" } },
  ]);
  expect(logged.mock.calls.flat().join(" ")).not.toContain("private connection data");
});

it("does not let its foreign keys block permanent list or account deletion", async () => {
  const w = await newWorld();
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  const listId = await withEventRecorder(recorder, () => createList(w.db, w.ali, { name: "Private" }));
  for (const job of jobs) await job();
  await w.db.delete(lists).where(eq(lists.id, listId));
  await w.db.delete(users).where(eq(users.id, w.ali));
  expect(await w.db.select({ userId: events.userId, listId: events.listId }).from(events)).toEqual([{ userId: null, listId: null }]);
});

it("calculates both phase gates from known events without duplicate opens or cross-list/user places", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Fixture" });
  const otherListId = await createList(w.db, w.ali, { name: "Other" });
  const inviteId = crypto.randomUUID();
  const browser1 = crypto.randomUUID();
  const browser2 = crypto.randomUUID();
  const t = (minutes: number) => new Date(Date.UTC(2026, 10, 6, 10, minutes));
  await w.db.insert(events).values([
    { type: "invite_opened", listId, visitorId: browser1, props: { inviteId }, createdAt: t(0) },
    { type: "invite_opened", listId, visitorId: browser1, props: { inviteId }, createdAt: t(1) },
    { type: "invite_opened", listId, visitorId: browser2, props: { inviteId }, createdAt: t(0) },
    { type: "invite_opened", listId, props: { inviteId }, createdAt: t(0) },
    { type: "invite_accepted", listId, userId: w.sara, visitorId: browser1, props: { inviteId }, createdAt: t(2) },
    { type: "invite_accepted", listId, userId: w.eve, props: { inviteId }, createdAt: t(2) },
    { type: "place_added", listId, userId: w.eve, acquisition: { source: null, medium: "qa", campaign: null, referrerHost: null, landingPath: "/" }, props: { placeId: crypto.randomUUID(), method: "manual" }, createdAt: t(3) },
    { type: "place_added", listId, userId: w.sara, props: { placeId: crypto.randomUUID(), method: "manual" }, createdAt: t(4) },
    { type: "place_added", listId, userId: w.sara, props: { placeId: crypto.randomUUID(), method: "manual" }, createdAt: t(10) },
    { type: "place_added", listId: otherListId, userId: w.sara, props: { placeId: crypto.randomUUID(), method: "manual" }, createdAt: t(3) },
    { type: "place_added", listId, userId: w.ali, props: { placeId: crypto.randomUUID(), method: "manual" }, createdAt: t(3) },
  ]);
  const query = await readFile("scripts/phase-gates.sql", "utf8");
  const result = await w.db.execute(sql.raw(query));
  expect(result).toMatchObject({ rows: [{
    invite_openers: 2, joined_openers: 1, invite_to_join_percent: "50.0000000000000000",
    joins: 2, joins_with_place: 1, joins_without_place: 1,
    median_join_to_first_place_seconds: 120, joins_with_place_under_3_minutes: 1,
    joins_with_place_under_3_minutes_percent: "50.0000000000000000",
    opens_without_browser_id: 1,
  }] });
});

it("records saved places, successful picks and visits with IDs and an allowed add method", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Private" });
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  const { place, visitId } = await withEventRecorder(recorder, async () => {
    const place = await addPlace(w.db, w.mailer, w.ali, listId, { name: "Secret place", method: "search" });
    expect((await pickForList(w.db, w.ali, listId)).place?.id).toBe(place.id);
    const visitId = await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-11-06", note: "Private note" });
    return { place, visitId };
  });
  for (const job of jobs) await job();
  const rows = await w.db.select().from(events);
  expect(rows.map(({ type, props }) => ({ type, props }))).toEqual([
    { type: "place_added", props: { placeId: place.id, method: "search" } },
    { type: "pick_tapped", props: { placeId: place.id } },
    { type: "visit_recorded", props: { placeId: place.id, visitId } },
  ]);
  expect(JSON.stringify(rows)).not.toMatch(/Secret place|Private note/);
});

it("counts new invites, anonymous opens and new memberships without counting retries as new joins", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Private" });
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  const link = await withEventRecorder(recorder, async () => {
    const link = await ensureInvite(w.db, w.ali, listId);
    await ensureInvite(w.db, w.ali, listId);
    expect((await getInvitePreview(w.db, link.token)).status).toBe("valid");
    expect(await acceptInvite(w.db, w.sara, link.token)).toBe(listId);
    await acceptInvite(w.db, w.sara, link.token);
    return link;
  });
  for (const job of jobs) await job();
  const rows = await w.db.select().from(events);
  expect(rows.map((r) => r.type)).toEqual(["invite_created", "invite_opened", "invite_accepted"]);
  expect(rows[1]).toMatchObject({ userId: null, visitorId: null, listId });
  expect(rows[2]).toMatchObject({ userId: w.sara, listId, props: rows[1].props });
  expect(JSON.stringify(rows)).not.toContain(link.token);
});


it("serves valid previews to owners and existing members without counting them as potential joiners", async () => {
  const w = await newWorld();
  const listId = await createList(w.db, w.ali, { name: "Shared list" });
  const link = await ensureInvite(w.db, w.ali, listId);
  await acceptInvite(w.db, w.sara, link.token);
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: (job) => { jobs.push(job); } });
  await withEventRecorder(recorder, async () => {
    for (const viewerId of [w.ali, w.sara]) {
      expect(await getInvitePreview(w.db, link.token, { viewerId })).toMatchObject({ status: "valid", listName: "Shared list" });
    }
  });
  for (const job of jobs.splice(0)) await job();
  expect(await w.db.select().from(events)).toEqual([]);
  await withEventRecorder(recorder, () => getInvitePreview(w.db, link.token, { viewerId: w.eve }));
  for (const job of jobs.splice(0)) await job();
  expect(await w.db.select().from(events)).toMatchObject([{ type: "invite_opened", userId: null, listId }]);
});

it("returns no activation percentage for an empty cohort and zero for a join without a place", async () => {
  const w = await newWorld();
  const query = sql.raw(await readFile("scripts/phase-gates.sql", "utf8"));
  expect(await w.db.execute(query)).toMatchObject({ rows: [{ joins: 0, median_join_to_first_place_seconds: null, joins_with_place_under_3_minutes_percent: null }] });
  const listId = await createList(w.db, w.ali, { name: "No additions" });
  await w.db.insert(events).values({ type: "invite_accepted", listId, userId: w.sara, props: { inviteId: crypto.randomUUID() } });
  const result = await w.db.execute(query);
  expect(result).toMatchObject({ rows: [{ joins: 1, joins_without_place: 1, median_join_to_first_place_seconds: null }] });
  expect(result).toMatchObject({ rows: [{ joins_with_place_under_3_minutes_percent: expect.stringMatching(/^0(?:\.0+)?$/) }] });
});

it("authorizes interactions and measures ordered creator and joiner cohorts", async () => {
  const w = await newWorld();
  const jobs: (() => Promise<void>)[] = [];
  const recorder = createEventRecorder({ db: async () => w.db, context: null, defer: job => jobs.push(job) });
  const gates = sql.raw(await readFile("scripts/phase-gates.sql", "utf8"));
  await w.db.execute(sql.raw("SET funnel.rollout = '2020-01-01T00:00:00Z'"));
  expect(await w.db.execute(gates)).toMatchObject({ rows: [{ activation: { creator_open_percent: null } }] });
  const listId = await withEventRecorder(recorder, async () => {
    const listId = await createList(w.db, w.ali, { name: "Test" });
    const link = await ensureInvite(w.db, w.ali, listId);
    const creator = { userId: w.ali, listId };
    const member = { userId: w.sara, listId };
    const page = { ...creator, type: "invite_page_opened", source: "settings" };
    const shared = { ...creator, type: "invite_shared", inviteId: link.id, method: "copy" };
    await recordInteraction(w.db, w.ali, shared);
    await recordInteraction(w.db, w.ali, page);
    await recordInteraction(w.db, w.ali, page);
    await recordInteraction(w.db, w.ali, { ...shared, method: "qr_shown" });
    await recordInteraction(w.db, w.ali, { ...shared, inviteId: crypto.randomUUID() });
    await recordInteraction(w.db, w.sara, page);
    await acceptInvite(w.db, w.sara, link.token);
    await expect(recordInteraction(w.db, w.sara, { ...page, ...member })).rejects.toMatchObject({ code: "forbidden" });
    const add = { ...member, type: "add_opened", entry: "tab" };
    await recordInteraction(w.db, w.sara, { ...add, text: "private" });
    await recordInteraction(w.db, w.sara, add);
    await recordInteraction(w.db, w.sara, { ...member, type: "add_abandoned", last_step: "link" });
    return listId;
  });
  for (const job of jobs) await job();
  await w.db.update(events).set({ createdAt: new Date("2021-01-01") }).where(sql`props->>'method' = 'copy'`);
  const rows = await w.db.select().from(events);
  expect(rows.filter(e => e.type === "invite_shared")).toHaveLength(2);
  for (const row of rows) {
    const { type, userId, listId, props } = row;
    expect(productEventSchema.safeParse({ type, userId, listId, props: { ...props, text: "private" } }).success).toBe(false);
  }
  expect(await w.db.execute(gates)).toMatchObject({ rows: [{ activation: {
    created_lists: 1, opened_lists: 1, shared_lists: 0, invited_pairs: 1, adding_pairs: 1, add_attempts: 1,
    abandonment_by_step: { link: { count: 1, percent: 100 } },
  } }] });
  await w.db.execute(sql`select set_config('funnel.qa', ${JSON.stringify({ lists: [listId] })}, false)`);
  expect(await w.db.execute(gates)).toMatchObject({ rows: [{ joins: 0, activation: { created_lists: 0, adding_pairs: 0 } }] });
  await w.db.execute(sql.raw("SET funnel.qa = '{}';"));
  await w.db.execute(sql.raw("SET funnel.rollout = '2100-01-01Z'"));
  expect(await w.db.execute(gates)).toMatchObject({ rows: [{ joins: 1, activation: { created_lists: 0, invited_pairs: 0 } }] });
});
