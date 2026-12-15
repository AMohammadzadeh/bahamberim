import { afterEach, describe, expect, it, vi } from "vitest";
import { requestLoginCode } from "./auth";
import { acceptInvite, ensureInvite } from "./invites";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import { addPlace, deletePlace, getPlaceDetails, listPlaces } from "./places";
import { worldWithList } from "./test-helpers";
import { markVisited, reopenPlace } from "./visits";
import { withNotificationWork } from "./notification-work";

it("returns saved mutations before blocked delivery and draining never repeats the save", async () => {
  const w = await withSara();
  const jobs: (() => Promise<void>)[] = [];
  let release = () => {};
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  const send = vi.fn(() => blocked);
  const mailer = { send };
  const place = await withNotificationWork((job) => { jobs.push(job); }, () =>
    addPlace(w.db, mailer, w.ali, w.listId, { name: "کافه" }));
  expect(send).not.toHaveBeenCalled();
  expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
  await withNotificationWork((job) => { jobs.push(job); }, async () => {
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-11-08" }, new Date(), mailer);
    await reopenPlace(w.db, w.ali, place.id, mailer);
    await deletePlace(w.db, w.ali, place.id, new Date(), mailer);
  });
  expect(jobs).toHaveLength(4);
  expect(send).not.toHaveBeenCalled();
  const deliveries = jobs.map((job) => job());
  release();
  await Promise.all(deliveries);
  expect(send).toHaveBeenCalledTimes(4);
  expect((await getPlaceDetails(w.db, w.ali, place.id).catch(() => null))).toBeNull();
});

const capReached: Mailer = {
  send: async () => {
    throw new DomainError("rate_limited", "سقف ارسال ایمیل پر شده. لطفاً بعداً دوباره امتحان کن");
  },
};
const sendThrows: Mailer = {
  send: async () => {
    throw new Error("connect failed for sara@example.com");
  },
};

async function withSara() {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  return w;
}

function spyOnErrorLog() {
  return vi.spyOn(console, "log").mockImplementation(() => {});
}

function expectLoggedOnce(log: ReturnType<typeof spyOnErrorLog>, fields: { event: string; listId: string; code: string }) {
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(log.mock.calls[0][0]))).toMatchObject({
    level: "error", message: "place notification failed",
    fields: { event: fields.event, listId: "[Filtered]", reason: fields.code },
  });
  expect(JSON.stringify(log.mock.calls[0])).not.toContain("example.com");
}

afterEach(() => vi.restoreAllMocks());

describe.each([
  ["the notification cap is reached", capReached, "rate_limited"],
  ["a send throws", sendThrows, "unexpected"],
])("when %s", (_name, failing, code) => {
  it("adding a place still succeeds and saves it", async () => {
    const w = await withSara();
    const log = spyOnErrorLog();
    const place = await addPlace(w.db, failing, w.ali, w.listId, { name: "کافه" });
    expect(place.name).toBe("کافه");
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
    expectLoggedOnce(log, { event: "added", listId: w.listId, code });
  });

  it("removing a place still succeeds and removes it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const log = spyOnErrorLog();
    await deletePlace(w.db, w.ali, place.id, new Date(), failing);
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(0);
    expectLoggedOnce(log, { event: "removed", listId: w.listId, code });
  });

  it("marking a place visited still succeeds and records it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const log = spyOnErrorLog();
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), failing);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("done");
    expectLoggedOnce(log, { event: "visited", listId: w.listId, code });
  });

  it("returning a place to unvisited still succeeds and records it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), w.mailer);
    const log = spyOnErrorLog();
    await reopenPlace(w.db, w.ali, place.id, failing);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("todo");
    expectLoggedOnce(log, { event: "reopened", listId: w.listId, code });
  });
});

describe("sign-in codes", () => {
  it("still report a failed send, because the person is waiting for the code", async () => {
    const w = await worldWithList();
    await expect(requestLoginCode(w.db, capReached, "ali@example.com", { address: "203.0.113.1" })).rejects.toMatchObject({ code: "rate_limited" });
  });
});

describe("recipient failures", () => {
  it.each([false, true])("stops subsequent recipients only on a budget refusal (rate limited: %s)", async (rateLimited) => {
    const w = await withSara();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.eve, token);
    const log = spyOnErrorLog();
    const send = vi.fn<Mailer["send"]>()
      .mockRejectedValueOnce(rateLimited ? new DomainError("rate_limited", "budget exhausted") : new Error("sara@example.com rejected"))
      .mockResolvedValue(undefined);
    await addPlace(w.db, { send }, w.ali, w.listId, { name: "کافه" });
    expect(send).toHaveBeenCalledTimes(rateLimited ? 1 : 2);
    if (!rateLimited) expect(new Set(send.mock.calls.map(([mail]) => mail.to)).size).toBe(2);
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
    expectLoggedOnce(log, { event: "added", listId: w.listId, code: rateLimited ? "rate_limited" : "unexpected" });
  });
});
