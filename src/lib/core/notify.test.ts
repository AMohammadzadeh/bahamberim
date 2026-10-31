import { afterEach, describe, expect, it, vi } from "vitest";
import { requestLoginCode } from "./auth";
import { acceptInvite, ensureInvite } from "./invites";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import { addPlace, deletePlace, getPlaceDetails, listPlaces } from "./places";
import { worldWithList } from "./test-helpers";
import { markVisited, reopenPlace } from "./visits";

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
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

function expectLoggedOnce(log: ReturnType<typeof spyOnErrorLog>) {
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls[0])).not.toContain("example.com");
}

afterEach(() => vi.restoreAllMocks());

describe.each([
  ["the notification cap is reached", capReached],
  ["a send throws", sendThrows],
])("when %s", (_name, failing) => {
  it("adding a place still succeeds and saves it", async () => {
    const w = await withSara();
    const log = spyOnErrorLog();
    const place = await addPlace(w.db, failing, w.ali, w.listId, { name: "کافه" });
    expect(place.name).toBe("کافه");
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
    expectLoggedOnce(log);
  });

  it("removing a place still succeeds and removes it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const log = spyOnErrorLog();
    await deletePlace(w.db, w.ali, place.id, new Date(), failing);
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(0);
    expectLoggedOnce(log);
  });

  it("marking a place visited still succeeds and records it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const log = spyOnErrorLog();
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), failing);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("done");
    expectLoggedOnce(log);
  });

  it("returning a place to unvisited still succeeds and records it", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), w.mailer);
    const log = spyOnErrorLog();
    await reopenPlace(w.db, w.ali, place.id, failing);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("todo");
    expectLoggedOnce(log);
  });
});

describe("sign-in codes", () => {
  it("still report a failed send, because the person is waiting for the code", async () => {
    const w = await worldWithList();
    await expect(requestLoginCode(w.db, capReached, "ali@example.com")).rejects.toMatchObject({ code: "rate_limited" });
  });
});
