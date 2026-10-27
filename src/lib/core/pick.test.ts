import { describe, expect, it } from "vitest";
import { pickForList, pickOne } from "./pick";
import { addPlace } from "./places";
import { listTypesFor } from "./types";
import { markVisited } from "./visits";
import { worldWithList } from "./test-helpers";

const p = (id: string, priority: "low" | "normal" | "high") => ({ id, priority });

describe("pickOne", () => {
  it("returns nothing when there is nothing to pick", () => {
    expect(pickOne([])).toBeNull();
  });

  it("weights high 3, normal 2, low 1", () => {
    const items = [p("low", "low"), p("normal", "normal"), p("high", "high")]; // total weight 6
    const at = (roll: number) => pickOne(items, { random: () => roll })?.id;
    expect(at(0.0)).toBe("low"); // 0..1
    expect(at(0.16)).toBe("low");
    expect(at(0.17)).toBe("normal"); // 1..3
    expect(at(0.49)).toBe("normal");
    expect(at(0.5)).toBe("high"); // 3..6
    expect(at(0.999)).toBe("high");
  });

  it("never repeats the excluded place when there is another choice", () => {
    const items = [p("a", "high"), p("b", "low")];
    for (let i = 0; i < 50; i++) expect(pickOne(items, { excludeId: "a" })?.id).toBe("b");
  });

  it("repeats the excluded place when it is the only one", () => {
    expect(pickOne([p("a", "high")], { excludeId: "a" })?.id).toBe("a");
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
