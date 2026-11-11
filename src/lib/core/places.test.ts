import { sql } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { acceptInvite, ensureInvite } from "./invites";
import { createList, updatePermissions } from "./lists";
import {
  type PlaceInput,
  type PlaceSpot,
  addPlace,
  deletePlace,
  editPlace,
  getPlaceDetails,
  listPlaces,
  listRestorablePlaces,
  restorePlace,
  setPlaceLocation,
} from "./places";
import { addType, deleteType, listTypesFor, renameType, reorderTypes } from "./types";
import { markVisited, reopenPlace } from "./visits";
import { emails, places, visits, wants } from "../db/schema";
import { type PlaceFormValues, draftOf, resumeDraft } from "../place-draft";
import { withLegacyPriority, worldWithList } from "./test-helpers";
import { getWantState, setWant } from "./wants";

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

const noLookup = async () => null;
const spotOf = (p: PlaceSpot): PlaceSpot => ({ lat: p.lat, lng: p.lng, address: p.address, city: p.city });

async function rowsAbout(w: Awaited<ReturnType<typeof worldWithList>>, placeId: string) {
  const [place] = await w.db.select().from(places).where(sql`${places.id} = ${placeId}`);
  return {
    place,
    visits: await w.db.select().from(visits).where(sql`${visits.placeId} = ${placeId}`).orderBy(visits.id),
    wants: await w.db.select().from(wants).where(sql`${wants.placeId} = ${placeId}`).orderBy(wants.userId),
  };
}

async function withSara() {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  return w;
}

describe("adding and viewing places", () => {
  it("needs only a name and fills in sensible defaults", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "  چیز فکتوری  " });
    expect(place).toMatchObject({ name: "چیز فکتوری", priority: "normal", status: "todo", typeId: null });
  });

  it("keeps type, note, link and location", async () => {
    const w = await worldWithList();
    const [, cafe] = await listTypesFor(w.db, w.ali, w.listId);
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, {
      name: "کافه",
      city: "تهران",
      typeId: cafe.id,
      note: "ریل خوبی بود",
      sourceUrl: "https://instagram.com/reel/abc",
      lat: 35.8,
      lng: 51.47,
    });
    const details = await getPlaceDetails(w.db, w.ali, place.id);
    expect(details).toMatchObject({
      typeName: "کافه",
      addedByName: "علی",
      listName: "با سارا",
      place: { note: "ریل خوبی بود", lat: 35.8 },
    });
    expect(details.can).toEqual({ edit: true, delete: true, visit: true });
  });

  it("rejects bad input", async () => {
    const w = await worldWithList();
    await rejectsWith(addPlace(w.db, w.mailer, w.ali, w.listId, { name: " " }), "invalid");
    await rejectsWith(addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x", sourceUrl: "javascript:alert(1)" }), "invalid");
    await rejectsWith(addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x", lat: 35 }), "invalid");
    await rejectsWith(addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x", lat: 135, lng: 51 }), "invalid");
  });

  it("refuses a type from another list", async () => {
    const w = await worldWithList();
    const other = await createList(w.db, w.ali, { name: "دیگه" });
    const [t] = await listTypesFor(w.db, w.ali, other);
    await rejectsWith(addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x", typeId: t.id }), "invalid");
  });

  it("is invisible to outsiders and to other lists", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    await rejectsWith(getPlaceDetails(w.db, w.eve, place.id), "not_found");
    await rejectsWith(listPlaces(w.db, w.eve, w.listId), "not_found");
    await rejectsWith(editPlace(w.db, w.eve, place.id, { name: "hack" }, place), "not_found");
  });

  it("ignores a priority sent by an old form (#240): it is neither stored nor used for the order", async () => {
    const w = await worldWithList();
    const t = (n: number) => new Date(`2026-01-0${n}T10:00:00Z`);
    const oldForm = { name: "مهم", priority: "high" } as PlaceInput;
    const important = await addPlace(w.db, w.mailer, w.ali, w.listId, oldForm, t(2));
    expect(important.priority).toBe("normal");
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "قدیمی" }, t(1));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "جدید" }, t(3));
    // a legacy high priority in the data no longer moves a place up: with no wants yet, the newest come first
    await withLegacyPriority(w.db, important, "high");
    expect((await listPlaces(w.db, w.ali, w.listId)).map((p) => p.name)).toEqual(["جدید", "مهم", "قدیمی"]);
  });

  it("orders by #239's wants once they are on: everyone, then weight, then newest", async () => {
    const w = await withSara();
    const t = (n: number) => new Date(`2026-01-0${n}T10:00:00Z`);
    const both = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "هر دو" }, t(1));
    const strong = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "حتماً" }, t(2));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "تازه" }, t(3));
    await w.db.execute(sql`select * from activate_member_wants()`);
    const choose = async (actor: string, placeId: string, level: "ordinary" | "strong") =>
      setWant(w.db, actor, placeId, { ...await getWantState(w.db, actor, placeId), level, streamId: crypto.randomUUID(), sequence: 1 });
    await choose(w.sara, both.id, "ordinary");
    await choose(w.ali, strong.id, "strong");
    // هر دو: everyone (ali imported + sara); حتماً: weight 2; تازه: weight 1 (ali's import)
    expect((await listPlaces(w.db, w.ali, w.listId)).map((p) => p.name)).toEqual(["هر دو", "حتماً", "تازه"]);
  });
});

describe("editing and deleting", () => {
  it("asks a pre-deploy form without a snapshot to reload and preserves the saved data", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Original", note: "Saved note" });
    await expect(editPlace(w.db, w.sara, place.id, { name: "Old client draft" }, undefined)).rejects.toMatchObject({
      code: "conflict",
      message: "این فرم قدیمیه. صفحه رو تازه کن و تغییرها رو دوباره بررسی کن.",
    });
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toEqual(place);
    await updatePermissions(w.db, w.ali, w.listId, { edit: "creator" });
    await rejectsWith(editPlace(w.db, w.sara, place.id, { name: "Old client draft" }, undefined), "forbidden");
    await rejectsWith(editPlace(w.db, w.eve, place.id, { name: "Old client draft" }, undefined), "not_found");
  });

  it("rejects a stale form instead of erasing another member's saved note", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Original" });
    const a = (await getPlaceDetails(w.db, w.ali, place.id)).place;
    const b = (await getPlaceDetails(w.db, w.sara, place.id)).place;
    await editPlace(w.db, w.ali, place.id, { ...a, note: "A saved note" }, a);
    await rejectsWith(editPlace(w.db, w.sara, place.id, { ...b, name: "B name" }, b), "conflict");
    expect((await getPlaceDetails(w.db, w.sara, place.id)).place).toMatchObject({
      name: "Original", note: "A saved note",
    });
    const fresh = (await getPlaceDetails(w.db, w.sara, place.id)).place;
    await editPlace(w.db, w.sara, place.id, { ...fresh, name: "B name" }, fresh);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({
      name: "B name", note: "A saved note",
    });
  });

  it("allows only one of two simultaneous edits from the same snapshot", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Original", note: "Original note" });
    const a = (await getPlaceDetails(w.db, w.ali, place.id)).place;
    const b = (await getPlaceDetails(w.db, w.sara, place.id)).place;
    const saves = await Promise.allSettled([
      editPlace(w.db, w.ali, place.id, { ...a, note: "A note" }, a),
      editPlace(w.db, w.sara, place.id, { ...b, note: "B note" }, b),
    ]);
    expect(saves.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    const failed = saves.find((s) => s.status === "rejected");
    expect(failed).toMatchObject({ status: "rejected", reason: { code: "conflict" } });
    const after = (await getPlaceDetails(w.db, w.ali, place.id)).place;
    expect(after.note).toBe(saves[0].status === "fulfilled" ? "A note" : "B note");
  });

  it("does not overwrite a pin moved while the edit form was open", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Original" });
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35, lng: 51 }, spotOf(place), noLookup);
    await rejectsWith(editPlace(w.db, w.sara, place.id, { ...place, name: "B name" }, place), "conflict");
    expect((await getPlaceDetails(w.db, w.sara, place.id)).place).toMatchObject({ lat: 35, lng: 51 });
  });

  it("checks current edit permission even for a previously loaded form", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "Original" });
    const before = (await getPlaceDetails(w.db, w.sara, place.id)).place;
    await updatePermissions(w.db, w.ali, w.listId, { edit: "creator" });
    await rejectsWith(editPlace(w.db, w.sara, place.id, { ...before, name: "B name" }, before), "forbidden");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.name).toBe("Original");
  });

  it("edits every field", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "قدیمی" });
    await editPlace(w.db, w.ali, place.id, { name: "جدید", priority: "low", note: "n", city: "شیراز" } as PlaceInput, place);
    const { place: after } = await getPlaceDetails(w.db, w.ali, place.id);
    // priority is no longer editable (#240): an old form's choice is dropped
    expect(after).toMatchObject({ name: "جدید", priority: "normal", note: "n", city: "شیراز" });
  });

  it("soft deletes, hides the place, and restores it", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    await deletePlace(w.db, w.ali, place.id);
    expect(await listPlaces(w.db, w.ali, w.listId)).toEqual([]);
    await rejectsWith(getPlaceDetails(w.db, w.ali, place.id), "not_found");
    expect((await listRestorablePlaces(w.db, w.ali, w.listId)).map((p) => p.id)).toEqual([place.id]);
    await restorePlace(w.db, w.ali, place.id);
    expect(await listPlaces(w.db, w.ali, w.listId)).toHaveLength(1);
  });

  it("cannot restore after 30 days and stops listing it", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    const deletedAt = new Date("2026-01-01T10:00:00Z");
    await deletePlace(w.db, w.ali, place.id, deletedAt);
    const day = 86_400_000;
    await restorePlace(w.db, w.ali, place.id, new Date(deletedAt.getTime() + 29 * day));
    await deletePlace(w.db, w.ali, place.id, deletedAt);
    const late = new Date(deletedAt.getTime() + 31 * day);
    await rejectsWith(restorePlace(w.db, w.ali, place.id, late), "expired");
    expect(await listRestorablePlaces(w.db, w.ali, w.listId, late)).toEqual([]);
  });

  it("does not let a member without delete permission restore", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    await deletePlace(w.db, w.ali, place.id);
    await rejectsWith(restorePlace(w.db, w.sara, place.id), "forbidden");
    expect(await listRestorablePlaces(w.db, w.sara, w.listId)).toEqual([]);
  });
});

describe("filters", () => {
  it("filters by type, status and distance", async () => {
    const w = await worldWithList();
    const [rest, cafe] = await listTypesFor(w.db, w.ali, w.listId);
    const near = { lat: 35.8, lng: 51.47 };
    const a = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "نزدیک", typeId: rest.id, ...near });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "دور", typeId: cafe.id, lat: 36.5, lng: 52.5 });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "بدون دسته‌بندی" });
    await markVisited(w.db, w.ali, a.id, { visitedOn: "2026-01-01" });

    const names = async (f: Parameters<typeof listPlaces>[3]) => (await listPlaces(w.db, w.ali, w.listId, f)).map((p) => p.name).sort();
    expect(await names({})).toEqual(["بدون دسته‌بندی", "دور"]); // to-do only by default
    expect(await names({ status: "done" })).toEqual(["نزدیک"]);
    expect(await names({ status: "all" })).toHaveLength(3);
    expect(await names({ status: "all", typeId: cafe.id })).toEqual(["دور"]);
    expect(await names({ status: "all", typeId: "none" })).toEqual(["بدون دسته‌بندی"]);
    expect(await names({ status: "all", near, maxKm: 10 })).toEqual(["نزدیک"]);
    const withDistance = await listPlaces(w.db, w.ali, w.listId, { status: "all", near });
    expect(withDistance.find((p) => p.name === "نزدیک")?.distanceKm).toBeCloseTo(0, 3);
  });
});

describe("place types", () => {
  it("adds, renames, reorders and deletes types; deleting keeps the places", async () => {
    const w = await worldWithList();
    const park = await addType(w.db, w.ali, w.listId, { name: "پارک", icon: "tree" });
    await renameType(w.db, w.ali, w.listId, park, "پارک و باغ");
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "ملت", typeId: park });
    let types = await listTypesFor(w.db, w.ali, w.listId);
    expect(types.find((t) => t.id === park)).toMatchObject({ name: "پارک و باغ", placeCount: 1, icon: "tree" });

    await reorderTypes(w.db, w.ali, w.listId, [park]);
    types = await listTypesFor(w.db, w.ali, w.listId);
    expect(types[0].id).toBe(park);

    await deleteType(w.db, w.ali, w.listId, park);
    const details = await getPlaceDetails(w.db, w.ali, place.id);
    expect(details.place.typeId).toBeNull();
    expect(details.typeName).toBeNull();
  });

  it("keeps types separate per list and rejects bad names", async () => {
    const w = await worldWithList();
    const other = await createList(w.db, w.ali, { name: "دیگه" });
    const [mine] = await listTypesFor(w.db, w.ali, w.listId);
    await rejectsWith(renameType(w.db, w.ali, other, mine.id, "x"), "not_found");
    await rejectsWith(addType(w.db, w.ali, w.listId, { name: " " }), "invalid");
  });

  it("follows the edit permission", async () => {
    const w = await withSara();
    await addType(w.db, w.sara, w.listId, { name: "جدید" });
    await updatePermissions(w.db, w.ali, w.listId, { edit: "creator" });
    await rejectsWith(addType(w.db, w.sara, w.listId, { name: "دیگه" }), "forbidden");
    await rejectsWith(addType(w.db, w.eve, w.listId, { name: "دیگه" }), "not_found");
  });
});

describe("telling members about new places", () => {
  it("emails the other members, not the person who added it", async () => {
    const w = await withSara();
    const send = vi.spyOn(w.mailer, "send");
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "طهران باربیکیو" });
    const mails = await w.db.query.emails.findMany();
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: "sara@example.com", kind: "place_added" });
    expect(mails[0].subject).toContain("طهران باربیکیو");
    expect(mails[0].body).toContain("/unsubscribe?");
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      html: expect.stringContaining("طهران باربیکیو"),
    }));
  });

  it("respects the switch on the profile", async () => {
    const w = await withSara();
    const { updateProfile } = await import("./auth");
    await updateProfile(w.db, w.sara, { notifyAdded: false });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "x" });
    expect(await w.db.query.emails.findMany()).toHaveLength(0);
  });
});

describe("telling members about removed places and status changes", () => {
  it("emails the other members when a place is removed", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "فودینو" });
    await w.db.delete(emails);
    await deletePlace(w.db, w.ali, place.id, new Date(), w.mailer);
    const mails = await w.db.query.emails.findMany();
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: "sara@example.com", kind: "place_removed" });
    expect(mails[0].body).toContain("فودینو");
  });

  it("emails when a place is marked visited and when it goes back to the to-do list", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "باغ کتاب" });
    await w.db.delete(emails);
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), w.mailer);
    await reopenPlace(w.db, w.ali, place.id, w.mailer);
    const mails = await w.db.query.emails.findMany();
    expect(mails.map((m) => m.kind)).toEqual(["place_status", "place_status"]);
    expect(mails[0].body).toContain("«رفته‌ها»");
    expect(mails[1].body).toContain("نرفته‌ها");
  });

  it("does not email when the status stays the same, or when the switch is off", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.sara, w.listId, { name: "x" });
    await w.db.delete(emails);
    // a visit that says "go again" keeps the place to do
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01", goAgain: true }, new Date(), w.mailer);
    expect(await w.db.query.emails.findMany()).toHaveLength(0);
    const { updateProfile } = await import("./auth");
    await updateProfile(w.db, w.sara, { notifyStatus: false, notifyRemoved: false });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-02" }, new Date(), w.mailer);
    await deletePlace(w.db, w.ali, place.id, new Date(), w.mailer);
    expect(await w.db.query.emails.findMany()).toHaveLength(0);
  });
});

describe("creating a list with chosen starting types", () => {
  it("uses the given types, drops duplicates and falls back to the defaults", async () => {
    const w = await worldWithList();
    const custom = await createList(w.db, w.ali, {
      name: "سفر",
      types: [{ name: "کافه", icon: "cup" }, { name: " کافه " }, { name: "پارک", icon: "tree" }],
    });
    expect((await listTypesFor(w.db, w.ali, custom)).map((t) => t.name)).toEqual(["کافه", "پارک"]);
    const bare = await createList(w.db, w.ali, { name: "ساده", types: [] });
    expect(await listTypesFor(w.db, w.ali, bare)).toEqual([]);
  });
});

describe("setting a location", () => {
  const cafe = { label: "خیابان ولیعصر، کوچهٔ نهم", city: "تهران" };

  it("changes the spot and takes the lookup's address, and checks the numbers", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "باروکال", note: "n" });
    const lookup = vi.fn(async () => cafe);
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35.7, lng: 51.4 }, spotOf(place), lookup);
    expect(lookup).toHaveBeenCalledWith({ lat: 35.7, lng: 51.4 });
    const { place: after } = await getPlaceDetails(w.db, w.ali, place.id);
    expect(after).toMatchObject({ lat: 35.7, lng: 51.4, address: cafe.label, city: "تهران", name: "باروکال", note: "n" });
    await rejectsWith(setPlaceLocation(w.db, w.ali, place.id, { lat: 135, lng: 51 }, spotOf(after), noLookup), "invalid");
    await rejectsWith(setPlaceLocation(w.db, w.eve, place.id, { lat: 35, lng: 51 }, spotOf(after), noLookup), "not_found");
  });

  it("moves a located place without touching its name, category, note, link, wants or visits", async () => {
    const w = await withSara();
    const [type] = await listTypesFor(w.db, w.ali, w.listId);
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, {
      name: "کافه", typeId: type.id, note: "یادداشت", sourceUrl: "https://example.com/x", lat: 35.7, lng: 51.4, address: "قدیمی", city: "تهران",
    });
    await markVisited(w.db, w.sara, place.id, { visitedOn: "2026-11-01" });
    await reopenPlace(w.db, w.ali, place.id);
    const before = await rowsAbout(w, place.id);

    await setPlaceLocation(w.db, w.sara, place.id, { lat: 35.71, lng: 51.41 }, spotOf(before.place), async () => ({ label: "جدید", city: "شمیران" }));

    const after = await rowsAbout(w, place.id);
    expect(after.place).toEqual({ ...before.place, lat: 35.71, lng: 51.41, address: "جدید", city: "شمیران" });
    expect(after.visits).toEqual(before.visits);
    expect(after.wants).toEqual(before.wants);
    expect(after.place.status).toBe("todo");
  });

  it("clears the old address and city when the lookup for the new spot fails or finds nothing", async () => {
    const w = await worldWithList();
    const located = { name: "کافه", lat: 35.7, lng: 51.4, address: "آدرس جای قبلی", city: "تهران" };
    const failing = async (): Promise<null> => {
      throw new Error("down");
    };
    for (const lookup of [noLookup, failing]) {
      const place = await addPlace(w.db, w.mailer, w.ali, w.listId, located);
      await setPlaceLocation(w.db, w.ali, place.id, { lat: 36.3, lng: 59.6 }, spotOf(place), lookup);
      expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({ lat: 36.3, lng: 59.6, address: null, city: null, name: "کافه" });
    }
  });

  it("cuts a long lookup label to the address limit instead of refusing the move", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35.7, lng: 51.4 }, spotOf(place), async () => ({ label: "آ".repeat(300), city: null }));
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place.address).toHaveLength(200);
  });

  it("confirming the same spot keeps the saved address and asks for no lookup", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", lat: 35.7, lng: 51.4, address: "از جست‌وجو", city: "تهران" });
    const lookup = vi.fn(noLookup);
    // the map reports its centre with float noise
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35.7 + 1e-9, lng: 51.4 - 1e-9 }, spotOf(place), lookup);
    expect(lookup).not.toHaveBeenCalled();
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toEqual(place);
  });

  it("refuses a pin screen opened before another member moved the pin, and writes nothing", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", lat: 35.7, lng: 51.4, address: "الف", city: "تهران" });
    const opened = spotOf(place);
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35.8, lng: 51.5 }, opened, async () => cafe);
    const moved = (await getPlaceDetails(w.db, w.ali, place.id)).place;
    await rejectsWith(setPlaceLocation(w.db, w.sara, place.id, { lat: 35.9, lng: 51.6 }, opened, async () => cafe), "conflict");
    // confirming the old spot on the stale screen is not a silent no-op either
    await rejectsWith(setPlaceLocation(w.db, w.sara, place.id, { lat: 35.7, lng: 51.4 }, opened, noLookup), "conflict");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toEqual(moved);
  });

  it("refuses a pin screen opened before another member saved the place's city", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", city: "تهران" });
    const opened = spotOf(place);
    await editPlace(w.db, w.ali, place.id, { ...place, city: "شیراز" }, place);
    await rejectsWith(setPlaceLocation(w.db, w.sara, place.id, { lat: 29.6, lng: 52.5 }, opened, async () => cafe), "conflict");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({ city: "شیراز", lat: null, lng: null });
  });

  it("lets only one of two simultaneous moves from the same screen state win", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", lat: 35.7, lng: 51.4 });
    const saves = await Promise.allSettled([
      setPlaceLocation(w.db, w.ali, place.id, { lat: 35.8, lng: 51.5 }, spotOf(place), async () => ({ label: "A", city: null })),
      setPlaceLocation(w.db, w.sara, place.id, { lat: 35.9, lng: 51.6 }, spotOf(place), async () => ({ label: "B", city: null })),
    ]);
    expect(saves.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    expect(saves.find((s) => s.status === "rejected")).toMatchObject({ reason: { code: "conflict" } });
    const after = (await getPlaceDetails(w.db, w.ali, place.id)).place;
    expect([after.address, after.lat]).toEqual(saves[0].status === "fulfilled" ? ["A", 35.8] : ["B", 35.9]);
  });

  it("refuses a pin screen from before this release (no starting spot) and one the member may no longer use", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    await expect(setPlaceLocation(w.db, w.sara, place.id, { lat: 35, lng: 51 }, undefined, noLookup)).rejects.toMatchObject({
      code: "conflict", message: "این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.",
    });
    await updatePermissions(w.db, w.ali, w.listId, { edit: "creator" });
    await rejectsWith(setPlaceLocation(w.db, w.sara, place.id, { lat: 35, lng: 51 }, spotOf(place), noLookup), "forbidden");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toEqual(place);
  });
});

describe("editing around a move (#248)", () => {
  const form = (p: typeof places.$inferSelect): PlaceFormValues => ({
    name: p.name, city: p.city ?? "", address: p.address ?? "", typeId: p.typeId, note: p.note ?? "", sourceUrl: p.sourceUrl ?? "", lat: p.lat, lng: p.lng,
  });

  it("a form typed in, then sent to the pin screen and back, saves the typing and keeps the new spot", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", note: "قبلی", lat: 35.7, lng: 51.4, address: "قدیمی" });
    const opened = form(place);
    const draft = draftOf({ ...opened, name: "کافهٔ نو", note: "تازه" }, opened);
    await setPlaceLocation(w.db, w.sara, place.id, { lat: 35.8, lng: 51.5 }, spotOf(place), async () => ({ label: "جدید", city: "تهران" }));

    const back = resumeDraft(form((await getPlaceDetails(w.db, w.sara, place.id)).place), draft!);
    expect(back.values).toMatchObject({ name: "کافهٔ نو", note: "تازه", lat: 35.8, address: "جدید", city: "تهران" });
    await editPlace(w.db, w.sara, place.id, back.values, back.original);
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({
      name: "کافهٔ نو", note: "تازه", lat: 35.8, lng: 51.5, address: "جدید", city: "تهران",
    });
  });

  it("a form opened before a move and saved without the round trip is refused", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", lat: 35.7, lng: 51.4 });
    const opened = form(place);
    await setPlaceLocation(w.db, w.ali, place.id, { lat: 35.8, lng: 51.5 }, spotOf(place), async () => ({ label: "جدید", city: null }));
    await rejectsWith(editPlace(w.db, w.sara, place.id, { ...opened, note: "پیش‌نویس" }, opened), "conflict");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({ lat: 35.8, address: "جدید", note: null });
  });

  it("after the round trip, another member's edit made in the meantime is still not overwritten", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه", lat: 35.7, lng: 51.4 });
    const opened = form(place);
    const draft = draftOf({ ...opened, name: "اسم سارا" }, opened);
    await editPlace(w.db, w.ali, place.id, { ...opened, note: "یادداشت علی" }, opened);
    const now = (await getPlaceDetails(w.db, w.sara, place.id)).place;
    await setPlaceLocation(w.db, w.sara, place.id, { lat: 35.8, lng: 51.5 }, spotOf(now), noLookup);

    const back = resumeDraft(form((await getPlaceDetails(w.db, w.sara, place.id)).place), draft!);
    await rejectsWith(editPlace(w.db, w.sara, place.id, back.values, back.original), "conflict");
    expect((await getPlaceDetails(w.db, w.ali, place.id)).place).toMatchObject({ name: "کافه", note: "یادداشت علی", lat: 35.8 });
  });
});
