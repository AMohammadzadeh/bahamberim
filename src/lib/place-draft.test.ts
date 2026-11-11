import { describe, expect, it } from "vitest";
import { type PlaceFormValues, draftOf, keepDraft, parseDraft, readDraft, resumeDraft } from "./place-draft";

const takeDraft = (storage: Parameters<typeof readDraft>[0] & Parameters<typeof keepDraft>[0], id: string) => {
  const draft = parseDraft(readDraft(storage, id));
  keepDraft(storage, id, null);
  return draft;
};

const opened: PlaceFormValues = {
  name: "کافه", city: "تهران", address: "قدیمی", typeId: "t1", note: "", sourceUrl: "", lat: 35.7, lng: 51.4,
};

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("unsaved edits around the pin screen (#248)", () => {
  it("keeps nothing when only untouched fields would come back", () => {
    expect(draftOf(opened, opened)).toBeNull();
  });

  it("brings back name, category, note and link, and takes the location fields fresh", () => {
    const draft = draftOf({ ...opened, name: "کافهٔ نو", typeId: null, note: "یادداشت", sourceUrl: "https://x.ir" }, opened)!;
    const fresh = { ...opened, address: "جدید", city: "", lat: 35.8, lng: 51.5 };
    const back = resumeDraft(fresh, draft);
    expect(back.values).toEqual({ ...fresh, name: "کافهٔ نو", typeId: null, note: "یادداشت", sourceUrl: "https://x.ir" });
    // the typed fields keep the snapshot they were edited against; the moved ones take the fresh one
    expect(back.original).toEqual({ ...fresh, name: "کافه", typeId: "t1", note: "", sourceUrl: "" });
  });

  it("is kept per place, read back, and survives storage that refuses or holds junk", () => {
    const storage = memoryStorage();
    const draft = draftOf({ ...opened, note: "n" }, opened);
    keepDraft(storage, "p1", draft);
    expect(takeDraft(storage, "p2")).toBeNull();
    expect(takeDraft(storage, "p1")).toEqual(draft);
    expect(takeDraft(storage, "p1")).toBeNull();

    keepDraft(storage, "p1", draft);
    keepDraft(storage, "p1", null);
    expect(storage.data.size).toBe(0);

    storage.setItem("bahamberim:place-draft:p1", "{not json");
    expect(takeDraft(storage, "p1")).toBeNull();
    storage.setItem("bahamberim:place-draft:p1", JSON.stringify({ values: { name: 1 }, original: {} }));
    expect(takeDraft(storage, "p1")).toBeNull();

    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    expect(() => keepDraft(blocked, "p1", draft)).not.toThrow();
    expect(readDraft(blocked, "p1")).toBeNull();
    expect(readDraft(undefined, "p1")).toBeNull();
  });
});
