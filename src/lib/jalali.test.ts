import { describe, expect, it } from "vitest";
import { daysInJalaliMonth, isoToJalali, jalaliToIso } from "./jalali";

const persian = new Intl.DateTimeFormat("en-US-u-ca-persian", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });

function viaIntl(iso: string) {
  const p = Object.fromEntries(persian.formatToParts(new Date(`${iso}T12:00:00Z`)).map((x) => [x.type, x.value]));
  return { year: Number(p.relatedYear ?? p.year), month: Number(p.month), day: Number(p.day) };
}

describe("Jalali calendar", () => {
  it("matches the platform's Persian calendar for every day from 1990 to 2060", () => {
    const d = new Date("1990-01-01T12:00:00Z");
    const end = new Date("2060-12-31T12:00:00Z");
    for (; d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const iso = d.toISOString().slice(0, 10);
      const j = isoToJalali(iso);
      expect(j, iso).toEqual(viaIntl(iso));
      expect(jalaliToIso(j), iso).toBe(iso);
    }
  });

  it("knows known dates", () => {
    expect(isoToJalali("2026-03-21")).toEqual({ year: 1405, month: 1, day: 1 });
    expect(jalaliToIso({ year: 1405, month: 8, day: 5 })).toBe("2026-10-27");
  });

  it("gives month lengths, including the leap Esfand", () => {
    expect(daysInJalaliMonth(1405, 1)).toBe(31);
    expect(daysInJalaliMonth(1405, 7)).toBe(30);
    expect(daysInJalaliMonth(1403, 12)).toBe(30); // 1403 is a leap year
    expect(daysInJalaliMonth(1404, 12)).toBe(29);
  });
});
