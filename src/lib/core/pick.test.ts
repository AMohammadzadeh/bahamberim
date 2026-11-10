import { describe, expect, it } from "vitest";
import { pickForList, pickOne } from "./pick";
import { addPlace } from "./places";
import { listTypesFor } from "./types";
import { markVisited } from "./visits";
import { worldWithList } from "./test-helpers";

/** A candidate with this weighted want score (ordinary 1, strong 2, summed over members). */
const p = (id: string, score: number) => ({ id, want: { score } });

describe("pickOne", () => {
  it("returns nothing when there is nothing to pick", () => {
    expect(pickOne([])).toBeNull();
  });

  it("weights each place 1 + its wants: nobody 1, one «بریم» 2, «بریم» and «حتماً بریم» 4", () => {
    const items = [p("nobody", 0), p("one", 1), p("strong-and-one", 3)]; // weights 1, 2, 4: total 7
    const at = (roll: number) => pickOne(items, { random: () => roll })?.id;
    expect(at(0.0)).toBe("nobody"); // 0..1
    expect(at(0.14)).toBe("nobody");
    expect(at(0.15)).toBe("one"); // 1..3
    expect(at(0.42)).toBe("one");
    expect(at(0.43)).toBe("strong-and-one"); // 3..7
    expect(at(0.999)).toBe("strong-and-one");
  });

  it("keeps a place nobody wants pickable (positive base weight)", () => {
    const items = [p("nobody", 0), p("everyone", 10)];
    expect(pickOne(items, { random: () => 0 })?.id).toBe("nobody");
    // weights 1 and 11: total 12, so «nobody» owns 0..1/12
    expect(pickOne(items, { random: () => 1 / 12 - 1e-9 })?.id).toBe("nobody");
    expect(pickOne(items, { random: () => 1 / 12 })?.id).toBe("everyone");
  });

  it("never repeats the excluded place when there is another choice", () => {
    const items = [p("a", 4), p("b", 0)];
    for (let i = 0; i < 50; i++) expect(pickOne(items, { excludeId: "a" })?.id).toBe("b");
  });

  it("repeats the excluded place when it is the only one", () => {
    expect(pickOne([p("a", 2)], { excludeId: "a" })?.id).toBe("a");
  });
});

describe("pickForList", () => {
  it("only picks places that are to do and match the filters", async () => {
    const w = await worldWithList();
    const [rest, cafe] = await listTypesFor(w.db, w.ali, w.listId);
    const done = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "رفته", typeId: cafe.id });
    await markVisited(w.db, w.ali, done.id, { visitedOn: "2026-01-01" });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه‌ی نرفته", typeId: cafe.id });
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "رستوران", typeId: rest.id });

    for (let i = 0; i < 30; i++) {
      const { place } = await pickForList(w.db, w.ali, w.listId, { typeId: cafe.id });
      expect(place?.name).toBe("کافه‌ی نرفته");
    }
    const all = await pickForList(w.db, w.ali, w.listId, {});
    expect(all.candidates).toBe(2);
  });

  it("says there is nothing to pick when nothing matches", async () => {
    const w = await worldWithList();
    expect(await pickForList(w.db, w.ali, w.listId, {})).toEqual({ place: null, candidates: 0 });
  });
});
