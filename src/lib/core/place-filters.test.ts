import { describe, expect, it } from "vitest";
import { applyFilters } from "./place-filters";

const base = { typeId: null, priority: "normal" as const, status: "todo" as const, lat: null, lng: null };

describe("applyFilters", () => {
  it("shows only to-do places by default and everything with status all", () => {
    const places = [{ ...base, id: 1 }, { ...base, id: 2, status: "done" as const }];
    expect(applyFilters(places, {}).map((p) => p.id)).toEqual([1]);
    expect(applyFilters(places, { status: "done" }).map((p) => p.id)).toEqual([2]);
    expect(applyFilters(places, { status: "all" })).toHaveLength(2);
  });

  it("matches type, no type and priority", () => {
    const places = [
      { ...base, id: 1, typeId: "a", priority: "high" as const },
      { ...base, id: 2, typeId: "b" },
      { ...base, id: 3 },
    ];
    expect(applyFilters(places, { typeId: "a" }).map((p) => p.id)).toEqual([1]);
    expect(applyFilters(places, { typeId: "none" }).map((p) => p.id)).toEqual([3]);
    expect(applyFilters(places, { priority: "high" }).map((p) => p.id)).toEqual([1]);
  });

  it("filters by distance and drops places without a location when a limit is set", () => {
    const near = { lat: 35.8, lng: 51.47 };
    const places = [
      { ...base, id: 1, lat: 35.8, lng: 51.47 },
      { ...base, id: 2, lat: 36.5, lng: 52.5 },
      { ...base, id: 3 },
    ];
    expect(applyFilters(places, { near, maxKm: 10 }).map((p) => p.id)).toEqual([1]);
    const all = applyFilters(places, { near });
    expect(all.map((p) => p.id)).toEqual([1, 2, 3]);
    expect(all[2].distanceKm).toBeNull();
  });
});
