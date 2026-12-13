import { sql } from "drizzle-orm";
import { acceptInvite, ensureInvite } from "@/lib/core/invites";
import { removeMember } from "@/lib/core/lists";
import { createSession, getSessionUser } from "@/lib/core/auth";
import { worldWithList } from "@/lib/core/test-helpers";
import { getCurrentUser } from "@/lib/session";
import { createMailer } from "@/lib/smtp";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";
import { searchPlacesAction } from "@/app/actions/search";
import { addPlaceAction } from "@/app/actions/places";
import { afterEach, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db/test-db";
import { getDb } from "@/lib/db";
import { privateReviews, reviewQueue } from "@/lib/instagram-review";
import { importReport } from "@/lib/instagram-outcomes";
import { startImport, readImport, observeSearch, observeSave } from "@/lib/instagram-import";
import { createHmac } from "node:crypto";
import { POST } from "./route";
import { config } from "@/lib/config";
import { POST as signal } from "@/app/api/instagram/feedback/route";

const jobs = vi.hoisted(() => [] as Array<() => Promise<void>>);
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => jobs.push(fn) }));
vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/smtp", () => ({ createMailer: vi.fn() }));
vi.mock("@/lib/push-queue", () => ({ createPushQueue: () => undefined }));
vi.mock("@/lib/product-event-request", () => ({ withProductEvents: (run: () => unknown) => run() }));
vi.mock("@/lib/search-provider", () => ({ getPlaceSearch: () => ({ search: async () => [place] }) }));
const settings = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/lib/config", async importOriginal => {
  const real = await importOriginal<typeof import("@/lib/config")>();
  return { ...real, config: { ...real.config, get productEvents() { return settings.enabled; } } };
});
afterEach(() => {
  settings.enabled = false;
  jobs.length = 0;
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const destination = { owner: "one", list: "list" };
async function paired(mode: string, enabled = true, target = destination) {
  settings.enabled = enabled;
  vi.stubEnv("INSTAGRAM_FEEDBACK", mode);
  vi.stubEnv("BOXAPI_ACCOUNT_ID", "brand");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", "fixture");
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const session = startImport(target)!;
  const time = Date.now();
  async function send(id: string, message: unknown) {
    const timestamp = String(Math.floor(time / 1000));
    const body = JSON.stringify({ event_type: "messaging", account_id: "brand", event_id: session.code + id,
      data: { sender: { id: session.key }, message, timestamp: time + (id === "share" ? 1 : 0) } });
    const signature = createHmac("sha256", "fixture").update(timestamp + "." + body).digest("hex");
    const result = await POST(new Request("https://example.test", { method: "POST", body,
      headers: { "x-boxapi-timestamp": timestamp, "x-boxapi-signature": "sha256=" + signature } }));
    expect(result.status).toBe(200);
  }
  await send("pair", { text: session.code });
  const share = { attachments: [{ type: "ig_post", payload: { title: "", url: "https://instagram.com/p/Fixture/?igsh=private" } }] };
  await send("share", share);
  await send("share", share);
  const read = () => readImport({ ...target, key: session.key });
  const result = read();
  expect(read()).toEqual(result);
  if (result.status !== "ready") throw Error("not paired");
  return { ...target, attempt: result.attempt, key: session.key };
}

const place = { name: "Test cafe", lat: 1, lng: 2, method: "search" as const };

it("follows a signed paired share through one successful save without a raw event or a member verdict", async () => {
  const db = await createTestDb();
  vi.mocked(getDb).mockResolvedValue(db);
  const context = await paired("aggregate");
  expect(context.attempt).toMatch(/^[a-f0-9]{32}$/);
  expect(context.attempt).not.toEqual(context.key);
  expect(observeSearch({ ...context, owner: "other" }, "wrong")).toBeUndefined();
  expect(observeSearch({ ...context, list: "other" }, "wrong")).toBeUndefined();
  const proof = observeSearch(context, "Test cafe")!.results([place])![0];
  observeSave({ ...context, list: "other" }, proof, place);
  observeSave(context, proof, place);
  observeSave(context, proof, place);
  await Promise.all(jobs.map(run => run()));
  expect(await importReport(db)).toEqual([expect.objectContaining({
    attempts: 1, post: 1, missingTitle: 1, suggestions: 0, returned: 1, manual: 1, savedManual: 1, noObservedSave: 0,
  })]);
  expect(await db.query.events.findMany()).toEqual([]);
});

it.each([["off", true], ["review", false], ["unexpected", true]] as const)("leaves the import unchanged and schedules no writes when disabled (%s)", async (mode, enabled) => {
  expect((await paired(mode, enabled)).attempt).toBeUndefined();
  expect(jobs).toHaveLength(0);
});

it("drops attribution on cancel, replacement or expiry and isolates storage failures", async () => {
  const cancelled = await paired("aggregate");
  const inFlight = observeSearch(cancelled, "test");
  readImport({ ...cancelled, cancel: true });
  const count = jobs.length;
  expect(inFlight?.results([place])).toBeUndefined();
  inFlight?.failed();
  expect(jobs).toHaveLength(count);
  expect(observeSearch(cancelled, "test")).toBeUndefined();
  const old = await paired("aggregate");
  const fresh = await paired("review");
  expect(observeSearch(old, "test")).toBeUndefined();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.now() + 301000);
  expect(observeSearch(fresh, "test")).toBeUndefined();
  vi.mocked(getDb).mockRejectedValue(new Error("secret"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await Promise.all(jobs.map(run => run()));
  expect(JSON.stringify(log.mock.calls)).toContain("Instagram totals unavailable");
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
});

it("attributes only a successful authorized save of the paired map result and tolerates a stale tab", async () => {
  const w = await worldWithList();
  await w.db.execute(sql`select * from activate_member_wants()`);
  vi.mocked(getDb).mockResolvedValue(w.db);
  vi.mocked(getCurrentUser).mockResolvedValue(await getSessionUser(w.db, await createSession(w.db, w.ali)));
  vi.mocked(createMailer).mockReturnValue(w.mailer as ReturnType<typeof createMailer>);
  const pairedResult = await paired("aggregate", true, { owner: w.ali, list: w.listId });
  const attempt = pairedResult.attempt!;
  const result = await searchPlacesAction("Test cafe", undefined, { list: w.listId, attempt });
  if (!result.ok) throw Error("search failed");
  const proof = result.data[0].proof!;
  expect(proof).toMatch(/^[a-f0-9]{64}$/);
  const selected = { ...place, method: "search" as const };
  expect((await addPlaceAction(w.listId, { ...selected, name: "" }, WRITE_PROTOCOL, { attempt, proof })).ok).toBe(false);
  expect((await addPlaceAction(w.listId, selected, WRITE_PROTOCOL, { attempt: "expired", proof })).ok).toBe(true);
  await Promise.all(jobs.splice(0).map(run => run()));
  expect((await importReport(w.db))[0].saved).toBe(0);
  expect((await addPlaceAction(w.listId, selected, WRITE_PROTOCOL, { attempt, proof })).ok).toBe(true);
  await Promise.all(jobs.splice(0).map(run => run()));
  expect((await importReport(w.db))[0].savedManual).toBe(1);
});

it("does not attribute a query or save after add permission is revoked", async () => {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  vi.mocked(getDb).mockResolvedValue(w.db);
  vi.mocked(getCurrentUser).mockResolvedValue(await getSessionUser(w.db, await createSession(w.db, w.sara)));
  vi.mocked(createMailer).mockReturnValue(w.mailer as ReturnType<typeof createMailer>);
  const result = await paired("aggregate", true, { owner: w.sara, list: w.listId });
  await removeMember(w.db, w.ali, w.listId, w.sara);
  const search = await searchPlacesAction("Test cafe", undefined, { list: w.listId, attempt: result.attempt! });
  expect(search).toEqual({ ok: true, data: [place] });
  expect((await addPlaceAction(w.listId, place, WRITE_PROTOCOL)).ok).toBe(false);
  await Promise.all(jobs.splice(0).map(run => run()));
  expect(await importReport(w.db)).toEqual([expect.objectContaining({ searched: 0, saved: 0 })]);
});

it("admits a possible miss only in review mode with independent visibility evidence", async () => {
  const db = await createTestDb();
  vi.mocked(getDb).mockResolvedValue(db);
  const reference = "https://www.instagram.com/p/Fixture/";
  const reviews = reviewQueue({ visible: url => url === reference, authorized: actor => actor === "reviewer" });
  vi.spyOn(privateReviews, "candidate").mockImplementation(reviews.candidate);
  for (const mode of ["aggregate", "review"]) {
    const context = await paired(mode);
    const proof = observeSearch(context, "Test cafe")!.results([place])![0];
    expect(reviews.read("reviewer")).toEqual([]);
    observeSave(context, proof, place);
    await Promise.all(jobs.splice(0).map(run => run()));
    const items = reviews.read("reviewer");
    if (mode === "aggregate") expect(items).toEqual([]);
    else expect(items).toEqual([{ reference, reason: "miss", version: 1, expires: expect.any(Number) }]);
  }
  reviews.remove("reviewer", reference);
  expect(reviews.read("reviewer")).toEqual([]);
  expect(JSON.stringify(await importReport(db))).not.toContain("Fixture");
});

it("accepts only same-origin authenticated discard signals and never echoes a reference", async () => {
  const w = await worldWithList();
  vi.mocked(getDb).mockResolvedValue(w.db);
  const target = { owner: w.ali, list: w.listId };
  const ctx = await paired("aggregate", true, target);
  async function send(origin: string) {
    const response = await signal(new Request("https://example.test/api/instagram/feedback", {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ action: "discard", list: w.listId, attempt: ctx.attempt }),
    }));
    expect(response.status).toBe(204);
  }
  vi.mocked(getCurrentUser).mockResolvedValue(await getSessionUser(w.db, await createSession(w.db, w.ali)));
  await send("https://unrelated.invalid");
  expect(readImport(ctx).status).toBe("ready");
  await send(new URL(config.appUrl).origin);
  expect(readImport(ctx).status).toBe("expired");
});

it("only counts the empty map response acknowledged by the current tab", async () => {
  const w = await worldWithList();
  vi.mocked(getDb).mockResolvedValue(w.db);
  vi.mocked(getCurrentUser).mockResolvedValue(await getSessionUser(w.db, await createSession(w.db, w.ali)));
  const ctx = await paired("aggregate", true, { owner: w.ali, list: w.listId });
  const stale = observeSearch(ctx, "old")!.empty()!;
  const latest = observeSearch(ctx, "new")!.empty()!;
  async function send(receipt: string) {
    await signal(new Request("https://example.test/api/instagram/feedback", {
      method: "POST", headers: { origin: new URL(config.appUrl).origin, "content-type": "application/json" },
      body: JSON.stringify({ action: "map", list: w.listId, attempt: ctx.attempt, receipt }),
    }));
    await Promise.all(jobs.splice(0).map(run => run()));
    return (await importReport(w.db))[0].noResults;
  }
  expect(await send(stale)).toBe(0);
  expect(await send(latest)).toBe(1);
  expect(await send(latest)).toBe(1);
});
