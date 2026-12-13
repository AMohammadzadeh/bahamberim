// Map result selection and server validation must use the same precision.
export const formCoordinate = (value: number) => value.toFixed(6);

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Latin digits to Persian digits, for anything shown to the person. */
export function fa(value: string | number): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Persian or Arabic digits to Latin, for reading what the person typed. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

const TEHRAN = "Asia/Tehran";

/** Today's date in Tehran as YYYY-MM-DD. */
export function todayInTehran(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TEHRAN, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "۱۴ مهر" (Persian calendar), or with the year when it is not this year. */
export function formatDay(isoDate: string, now = new Date()): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  const year = (d: Date) => new Intl.DateTimeFormat("en-US-u-ca-persian", { timeZone: TEHRAN, year: "numeric" }).format(d);
  const sameYear = year(date) === year(now);
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: TEHRAN,
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** "امروز", "دیروز" or the Persian date. */
export function formatDayRelative(isoDate: string, now = new Date()): string {
  const today = todayInTehran(now);
  if (isoDate === today) return "امروز";
  if (isoDate === addDays(today, -1)) return "دیروز";
  return formatDay(isoDate, now);
}

/** Whole days from now until the date (at least 0). */
export function daysUntil(date: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((date.getTime() - now.getTime()) / 86_400_000));
}

export function formatKm(km: number): string {
  if (km < 1) return `${fa(Math.max(1, Math.round(km * 10) * 100))} متر`;
  const rounded = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
  return `${fa(String(rounded).replace(".", "٫"))} کیلومتر`;
}

export function timeAgo(date: Date, now = new Date()): string {
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days <= 0) return "امروز";
  if (days === 1) return "دیروز";
  if (days < 30) return `${fa(days)} روز پیش`;
  if (days < 365) return `${fa(Math.floor(days / 30))} ماه پیش`;
  return `${fa(Math.floor(days / 365))} سال پیش`;
}

export const AUDIENCE_LABEL = { partner: "همراه", friend: "دوست", family: "خانواده", alone: "تنهایی" } as const;
