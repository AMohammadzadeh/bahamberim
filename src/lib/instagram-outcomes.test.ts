import { afterEach, expect, it, vi } from "vitest";
import { createTestDb } from "./db/test-db";
import { addCounts, importReport, observeImport, type Metric } from "./instagram-outcomes";

afterEach(() => vi.useRealTimers());

it("counts a paired attempt and repeated search only once, without recording the query", async () => {
  const db = await createTestDb();
  const writes: Promise<unknown>[] = [];
  const count = (metrics: Metric[]) => writes.push(addCounts(db, metrics));
  const attempt = observeImport({ query: "کافه باغ", source: "reel", extraction: "suggestion", count });
  attempt.returned();
  attempt.returned();
  attempt.search("كافه‌ باغ");
  attempt.search("كافه‌ باغ");
  await Promise.all(writes);
  const report = await importReport(db);
  expect(report).toEqual([expect.objectContaining({
    version: 1, attempts: 1, suggestions: 1, returned: 1, reel: 1, formatting: 1, coverage: 1,
    searched: 1, saved: 0, noObservedSave: 1,
  })]);
  expect(JSON.stringify(report)).not.toContain("باغ");
});

const spot = { name: "Cafe Rose", lat: 35.1234562, lng: 51.123456 };
it.each([
  ["کافه باغ", "کــافه باغ", "savedFormatting", undefined],
  ["Cafe Rose", "Cafe Rose", "savedUnchanged", undefined],
  ["Cafe Rose", "Café rose", "savedFormatting", undefined],
  ["Cafe Rose", "Cafe Rosse", "savedEdited", undefined],
  ["Cafe Rose", "Cafe Garden", "savedEdited", "mismatch"],
  ["", "Cafe Rose", "savedManual", "miss"],
] as const)("only attributes the chosen result in the latest search for %s → %s", (query, submitted, metric, reason) => {
  const keys: Metric[] = [];
  const attempt = observeImport({ query, source: "post", extraction: query ? "suggestion" : "empty",
    count: values => keys.push(...values) });
  const old = attempt.search("previous");
  const latest = attempt.search(submitted);
  expect(old.results([spot])).toBeUndefined();
  old.failed();
  const ticket = latest.results([spot])![0];
  const saved = { ...spot, lat: 35.123456, method: "search" };
  attempt.save(ticket, { ...saved, method: "manual" });
  attempt.save(ticket, { ...saved, lng: 50 });
  attempt.save("unrelated", saved);
  expect(keys).not.toContain("saved");
  expect(attempt.save(ticket, saved)).toBe(reason);
  expect(attempt.save(ticket, saved)).toBeUndefined();
  expect(keys.filter(k => k === metric)).toHaveLength(1);
  expect(keys).not.toContain("mapFailed");
});

it("keeps empty and failed map responses separate and counts each once", () => {
  const keys: Metric[] = [];
  const attempt = observeImport({ query: "", source: "multiple", extraction: "ambiguous", count: m => keys.push(...m) });
  const stale = attempt.search("Cafe").failed()!;
  const empty = attempt.search("Cafe").empty()!;
  attempt.acknowledge(stale);
  attempt.acknowledge("bogus");
  expect(keys).toEqual(["attempts", "multiple", "ambiguous", "searched", "manual"]);
  attempt.acknowledge(attempt.search("Cafe").failed()!);
  attempt.acknowledge(empty);
  expect(keys).not.toContain("noResults");
  const latest = attempt.search("Cafe").empty()!;
  attempt.acknowledge(latest);
  attempt.acknowledge(latest);
  expect(keys).toEqual(["attempts", "multiple", "ambiguous", "searched", "manual", "mapFailed", "noResults"]);
});
