"use client";

import { fa } from "@/lib/format";
import { JALALI_MONTHS, daysInJalaliMonth, isoToJalali, jalaliToIso } from "@/lib/jalali";
import { cx, inputClass } from "./ui";

/**
 * A Persian-calendar date picker: three drop-downs (day, month, year) that work well on a phone.
 * The value is a Gregorian "YYYY-MM-DD" string; `max` is the latest date that can be chosen.
 */
export function JalaliDateField({
  value,
  max,
  onChange,
  yearsBack = 10,
  label = "تاریخ",
}: {
  value: string;
  max: string;
  onChange: (iso: string) => void;
  yearsBack?: number;
  label?: string;
}) {
  const current = isoToJalali(value);
  const latest = isoToJalali(max);
  const years = Array.from({ length: yearsBack + 1 }, (_, i) => latest.year - i);

  function change(next: Partial<typeof current>) {
    const merged = { ...current, ...next };
    merged.day = Math.min(merged.day, daysInJalaliMonth(merged.year, merged.month));
    let iso = jalaliToIso(merged);
    if (iso > max) iso = max;
    onChange(iso);
  }

  const dayCount = daysInJalaliMonth(current.year, current.month);
  const selectClass = cx(inputClass, "w-full px-3 py-3 text-center");

  return (
    <div className="grid grid-cols-[1fr_1.6fr_1.3fr] gap-2" role="group" aria-label={label}>
      <select aria-label="روز" className={selectClass} value={current.day} onChange={(e) => change({ day: Number(e.target.value) })}>
        {Array.from({ length: dayCount }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {fa(d)}
          </option>
        ))}
      </select>
      <select aria-label="ماه" className={selectClass} value={current.month} onChange={(e) => change({ month: Number(e.target.value) })}>
        {JALALI_MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
      <select aria-label="سال" className={selectClass} value={current.year} onChange={(e) => change({ year: Number(e.target.value) })}>
        {(years.includes(current.year) ? years : [current.year, ...years]).map((y) => (
          <option key={y} value={y}>
            {fa(y)}
          </option>
        ))}
      </select>
    </div>
  );
}
