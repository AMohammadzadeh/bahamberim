import { describe, expect, it } from "vitest";
import { EMPTY_MEMORY, dismissInstall, hasEngaged, parseMemory, recordVisit, shouldOfferInstall } from "./install-prompt";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 10, 3, 12);

describe("recordVisit", () => {
  it("remembers the first day and does not count the same day twice", () => {
    const m = recordVisit(recordVisit(EMPTY_MEMORY, "2026-11-03"), "2026-11-03");
    expect(m).toMatchObject({ firstDay: "2026-11-03", returned: false });
  });

  it("marks a visit on a different day as a return", () => {
    const m = recordVisit(recordVisit(EMPTY_MEMORY, "2026-11-03"), "2026-11-04");
    expect(m).toMatchObject({ firstDay: "2026-11-03", returned: true });
  });
});

describe("shouldOfferInstall", () => {
  it("stays quiet until this visit has been counted", () => {
    expect(shouldOfferInstall(EMPTY_MEMORY, { engaged: true, now })).toBe(false);
  });

  it("stays quiet on the first open for someone who has done nothing yet", () => {
    const m = recordVisit(EMPTY_MEMORY, "2026-11-03");
    expect(shouldOfferInstall(m, { engaged: false, now })).toBe(false);
  });

  it("offers after the person added a place or joined a list", () => {
    const m = recordVisit(EMPTY_MEMORY, "2026-11-03");
    expect(shouldOfferInstall(m, { engaged: true, now })).toBe(true);
  });

  it("offers on a second, different day", () => {
    const m = recordVisit(recordVisit(EMPTY_MEMORY, "2026-11-03"), "2026-11-05");
    expect(shouldOfferInstall(m, { engaged: false, now })).toBe(true);
  });

  it("waits 14 days after the first dismissal, then offers once more", () => {
    const m = dismissInstall(recordVisit(EMPTY_MEMORY, "2026-11-03"), now);
    expect(shouldOfferInstall(m, { engaged: true, now: now + 13 * DAY })).toBe(false);
    expect(shouldOfferInstall(m, { engaged: true, now: now + 14 * DAY })).toBe(true);
  });

  it("never offers again after the second dismissal", () => {
    const m = dismissInstall(dismissInstall(recordVisit(EMPTY_MEMORY, "2026-11-03"), now), now + 15 * DAY);
    expect(shouldOfferInstall(m, { engaged: true, now: now + 400 * DAY })).toBe(false);
  });
});

describe("parseMemory", () => {
  it("falls back to empty for missing or broken storage", () => {
    expect(parseMemory(null)).toEqual(EMPTY_MEMORY);
    expect(parseMemory("not json")).toEqual(EMPTY_MEMORY);
    expect(parseMemory('{"dismissals":"x"}')).toEqual(EMPTY_MEMORY);
  });

  it("reads back what was stored", () => {
    const m = dismissInstall(recordVisit(EMPTY_MEMORY, "2026-11-03"), now);
    expect(parseMemory(JSON.stringify(m))).toEqual(m);
  });
});

describe("hasEngaged", () => {
  it("is true when any list has a place or was joined, not created", () => {
    expect(hasEngaged([])).toBe(false);
    expect(hasEngaged([{ role: "creator", placeCount: 0 }])).toBe(false);
    expect(hasEngaged([{ role: "creator", placeCount: 1 }])).toBe(true);
    expect(hasEngaged([{ role: "member", placeCount: 0 }])).toBe(true);
  });
});
