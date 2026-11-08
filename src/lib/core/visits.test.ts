import { describe, expect, it } from "vitest";
import { acceptInvite, ensureInvite } from "./invites";
import { updatePermissions } from "./lists";
import { addPlace, deletePlace, getPlaceDetails, listPlaces } from "./places";
import { listTypesFor } from "./types";
import { editVisit, markVisited, removeVisit, reopenPlace, visitHistory } from "./visits";
import { worldWithList } from "./test-helpers";

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("marking a place visited", () => {
  it("records date, stars, note and moves the place out of the to-do list", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-03-01", rating: 5, note: "عالی", goAgain: false });
    const details = await getPlaceDetails(w.db, w.ali, place.id);
    expect(details.place.status).toBe("done");
    expect(details.visits).toMatchObject([{ visitedOn: "2026-03-01", rating: 5, note: "عالی", byName: "علی" }]);
    expect(await listPlaces(w.db, w.ali, w.listId)).toEqual([]);
    expect(await listPlaces(w.db, w.ali, w.listId, { status: "done" })).toHaveLength(1);
  });

  it("keeps the place to do when the visit says go again", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-03-01", goAgain: true });
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("todo");
  });

  it("supports several visits; the latest one decides the status", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01", rating: 4, goAgain: true });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-02-01", rating: 3, goAgain: false });
    const details = await getPlaceDetails(w.db, w.ali, place.id);
    expect(details.visits.map((v) => v.visitedOn)).toEqual(["2026-02-01", "2026-01-01"]);
    expect(details.place.status).toBe("done");
  });

  it("recalculates the status when a visit is edited or removed", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const v = await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01", goAgain: false });
    await editVisit(w.db, w.ali, v, { visitedOn: "2026-01-02", goAgain: true, rating: 2 });
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("todo");
    await editVisit(w.db, w.ali, v, { visitedOn: "2026-01-02", goAgain: false });
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("done");
    await removeVisit(w.db, w.ali, v);
    const after = await getPlaceDetails(w.db, w.ali, place.id);
    expect(after.place.status).toBe("todo");
    expect(after.visits).toEqual([]);
  });

  it("rejects bad input", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await rejectsWith(markVisited(w.db, w.ali, place.id, { visitedOn: "امروز" }), "invalid");
    await rejectsWith(markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01", rating: 6 }), "invalid");
  });

  it("follows the permission and refuses outsiders and deleted places", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await updatePermissions(w.db, w.ali, w.listId, { visit: "creator" });
    await rejectsWith(markVisited(w.db, w.sara, place.id, { visitedOn: "2026-01-01" }), "forbidden");
    await rejectsWith(markVisited(w.db, w.eve, place.id, { visitedOn: "2026-01-01" }), "not_found");
    await deletePlace(w.db, w.ali, place.id);
    await rejectsWith(markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01" }), "not_found");
  });
});

describe("visit history", () => {
  it("lists visits newest first with a summary by type and filters by type", async () => {
    const w = await worldWithList();
    const [rest, cafe] = await listTypesFor(w.db, w.ali, w.listId);
    const a = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف", typeId: rest.id });
    const b = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "ب", typeId: cafe.id });
    const c = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "ج" });
    await markVisited(w.db, w.ali, a.id, { visitedOn: "2026-01-01", rating: 4 });
    await markVisited(w.db, w.ali, a.id, { visitedOn: "2026-03-01", rating: 5, goAgain: true });
    await markVisited(w.db, w.ali, b.id, { visitedOn: "2026-02-01" });
    await markVisited(w.db, w.ali, c.id, { visitedOn: "2026-02-15" });

    const history = await visitHistory(w.db, w.ali, w.listId);
    expect(history.entries.map((e) => e.visitedOn)).toEqual(["2026-03-01", "2026-02-15", "2026-02-01", "2026-01-01"]);
    expect(history.placesVisited).toBe(3);
    expect(history.byType.map((t) => [t.name, t.count]).sort()).toEqual([
      ["بدون دسته‌بندی", 1],
      ["رستوران", 1],
      ["کافه", 1],
    ]);

    const onlyCafes = await visitHistory(w.db, w.ali, w.listId, { typeId: cafe.id });
    expect(onlyCafes.entries.map((e) => e.placeName)).toEqual(["ب"]);
    expect(onlyCafes.placesVisited).toBe(3); // the summary ignores the filter
  });

  it("ignores deleted places and hides the list from outsiders", async () => {
    const w = await worldWithList();
    const a = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await markVisited(w.db, w.ali, a.id, { visitedOn: "2026-01-01" });
    await deletePlace(w.db, w.ali, a.id);
    expect((await visitHistory(w.db, w.ali, w.listId)).entries).toEqual([]);
    await rejectsWith(visitHistory(w.db, w.eve, w.listId), "not_found");
  });
});

describe("go again", () => {
  it("returns a visited place to the to-do list and keeps its visits", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01", rating: 5 });
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.status).toBe("done");
    await reopenPlace(w.db, w.ali, place.id);
    const after = await getPlaceDetails(w.db, w.ali, place.id);
    expect(after.place.status).toBe("todo");
    expect(after.visits).toHaveLength(1);
    await rejectsWith(reopenPlace(w.db, w.eve, place.id), "not_found");
  });
});
