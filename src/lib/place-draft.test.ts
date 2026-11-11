import { describe, expect, it } from "vitest";
import { type DraftOwner, type PlaceFormValues, draftOf, forgetDrafts, keepDraft, parseDraft, readDraft, resumeDraft } from "./place-draft";

const ali: DraftOwner = { userId: "u-ali", placeId: "p1" };
const sara: DraftOwner = { userId: "u-sara", placeId: "p1" };

const takeDraft = (storage: ReturnType<typeof memoryStorage>, owner: DraftOwner) => {
  const draft = parseDraft(readDraft(storage, owner));
  keepDraft(storage, owner, null);
  return draft;
};

const opened: PlaceFormValues = {
  name: "کافه", city: "تهران", address: "قدیمی", typeId: "t1", note: "", sourceUrl: "", lat: 35.7, lng: 51.4,
};

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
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

  it("is kept per person and place, read back, and survives storage that refuses or holds junk", () => {
    const storage = memoryStorage();
    const draft = draftOf({ ...opened, note: "n" }, opened);
    keepDraft(storage, ali, draft);
    expect(takeDraft(storage, { ...ali, placeId: "p2" })).toBeNull();
    expect(takeDraft(storage, ali)).toEqual(draft);
    expect(takeDraft(storage, ali)).toBeNull();

    keepDraft(storage, ali, draft);
    keepDraft(storage, ali, null);
    expect(storage.data.size).toBe(0);

    storage.setItem("bahamberim:place-draft:u-ali:p1", "{not json");
    expect(takeDraft(storage, ali)).toBeNull();
    storage.setItem("bahamberim:place-draft:u-ali:p1", JSON.stringify({ values: { name: 1 }, original: {} }));
    expect(takeDraft(storage, ali)).toBeNull();

    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    expect(() => keepDraft(blocked, ali, draft)).not.toThrow();
    expect(readDraft(blocked, ali)).toBeNull();
    expect(readDraft(undefined, ali)).toBeNull();
  });

  it("never hands one person's draft to another who opens the same shared place in that tab (#249 review)", () => {
    const storage = memoryStorage();
    keepDraft(storage, ali, draftOf({ ...opened, note: "یادداشت خصوصی علی" }, opened));
    expect(readDraft(storage, sara)).toBeNull();
    // and it is still Ali's when he comes back
    expect(parseDraft(readDraft(storage, ali))?.values.note).toBe("یادداشت خصوصی علی");
  });

  it("sign-out forgets every kept draft and nothing else", () => {
    const storage = memoryStorage();
    keepDraft(storage, ali, draftOf({ ...opened, note: "a" }, opened));
    keepDraft(storage, { ...ali, placeId: "p2" }, draftOf({ ...opened, note: "b" }, opened));
    storage.setItem("other-feature", "kept");
    forgetDrafts(storage);
    expect([...storage.data.keys()]).toEqual(["other-feature"]);
    expect(() => forgetDrafts(undefined)).not.toThrow();
  });
});
