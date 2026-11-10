import { fa } from "./format";
import type { Level } from "./want-sync";

/** The six user-made scales, in DESIGN.md's order (color.type, user-made). */
export const PEOPLE_SCALES = ["plum", "iris", "grass", "cyan", "pink", "jade"] as const;
export type PersonScale = (typeof PEOPLE_SCALES)[number];

/** A person's home colour: one of the six scales, chosen from the account id. */
export function homeScale(userId: string): PersonScale {
  let h = 0x811c9dc5; // FNV-1a: stable, cheap and well spread for short ids
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return PEOPLE_SCALES[(h >>> 0) % PEOPLE_SCALES.length];
}

/**
 * People's colours inside one list (DESIGN.md glyph.initial; owner, 2026-11-10, #240): distinct within a list of up
 * to six. Members are taken in joining order, creator first (`stripOrder`). Each gets their home colour unless an
 * earlier member has it, otherwise the next scale after it in DESIGN.md's order that is still free. Once all six
 * are taken (the seventh member on), members get their home colour and repeats are accepted. A pure function of
 * the current members: nothing is stored, so a later member's colour can change when an earlier one leaves.
 */
export function listColours(membersInStripOrder: readonly { userId: string }[]): Map<string, PersonScale> {
  const taken = new Set<PersonScale>();
  const colours = new Map<string, PersonScale>();
  for (const { userId } of membersInStripOrder) {
    const home = homeScale(userId);
    let scale = home;
    if (taken.size < PEOPLE_SCALES.length && taken.has(home)) {
      const start = PEOPLE_SCALES.indexOf(home);
      for (let step = 1; step < PEOPLE_SCALES.length; step++) {
        const candidate = PEOPLE_SCALES[(start + step) % PEOPLE_SCALES.length];
        if (!taken.has(candidate)) {
          scale = candidate;
          break;
        }
      }
    }
    taken.add(scale);
    colours.set(userId, scale);
  }
  return colours;
}

export const initialOf = (name: string | null) => (name ?? "").trim().charAt(0) || "؟";
export const displayName = (name: string | null) => name?.trim() || "یکی از اعضا";

export interface Person {
  userId: string;
  name: string | null;
}

/** The members strip's order: the list's creator first, then by joining. `members` comes in joining order. */
export function stripOrder<T extends Person & { role: string }>(members: T[]): T[] {
  return [...members].sort((a, b) => Number(b.role === "creator") - Number(a.role === "creator"));
}

/** «فقط تو» · «سارا و تو» · «تو و N نفر دیگه» */
export function stripLabel(memberCount: number, other: string | null): string {
  if (memberCount <= 1) return "فقط تو";
  if (memberCount === 2) return `${displayName(other)} و تو`;
  return `تو و ${fa(memberCount - 1)} نفر دیگه`;
}

export interface OtherWant {
  userId: string;
  name: string | null;
  level: "ordinary" | "strong";
}

/** Other members who want a place: the one who added it first, then the members strip's order. */
export function orderWanters<T extends { userId: string }>(wanters: T[], adderId: string | null, strip: string[]): T[] {
  const pos = (id: string) => (id === adderId ? -1 : strip.indexOf(id) < 0 ? strip.length : strip.indexOf(id));
  return [...wanters].sort((a, b) => pos(a.userId) - pos(b.userId));
}

interface Situation {
  memberCount: number;
  mine: Level;
  /** other members who want it, in display order */
  others: OtherWant[];
}

/** Place details, beside the seats: exactly the approved prototype's `words()` (#240 product decision 1). */
export function detailsLine({ memberCount, mine, others }: Situation): string {
  const names = others.map((o) => displayName(o.name));
  if (memberCount <= 1) return mine === "strong" ? "حتماً بریم" : "";
  if (mine !== "none" && others.length + 1 >= memberCount) return memberCount === 2 ? "هر دو گفتید بریم" : "همه گفتید بریم";
  if (mine !== "none" && others.length === 0) return `فقط تو گفتی ${mine === "strong" ? "حتماً " : ""}بریم`;
  if (mine !== "none") return `تو و ${others.length === 1 ? names[0] : `${fa(others.length)} نفر دیگه`} گفتید بریم`;
  if (others.length === 0) return "";
  if (others.length === 1) return `${names[0]} گفته ${others[0].level === "strong" ? "حتماً " : ""}بریم`;
  return `${others.length === 2 ? `${names[0]} و ${names[1]}` : `${fa(others.length)} نفر`} گفتن بریم`;
}

/** Pick-one, under the chosen place: exactly the approved prototype's `doPick()` line. */
export function pickLine({ memberCount, mine, others }: Situation): string {
  const me = mine !== "none";
  const names = others.map((o) => displayName(o.name));
  const also = me ? " هم" : "";
  if (others.length === 1) return `${names[0]}${also} گفته بریم`;
  if (others.length > 1) {
    const who = others.length === 2 ? `${names[0]} و ${names[1]}` : `${fa(others.length)} نفر${me ? " دیگه" : ""}`;
    return `${who}${also} گفتن بریم`;
  }
  if (!me) return "";
  return memberCount <= 1 ? (mine === "strong" ? "حتماً بریم" : "") : "تو گفتی بریم";
}

/**
 * The brief message after your tap: «حتماً بریم» when your seat becomes strong, the agreement words when your tap
 * completes agreement; none on a plain tap, none on a one-member list (the seat and its words already say it,
 * product 2026-11-10), and nothing about telling anyone.
 */
export function agreementMessage(memberCount: number, othersWanting: number, before: Level, after: Level): string | null {
  if (memberCount <= 1) return null;
  if (after === "strong" && before !== "strong") return "حتماً بریم";
  if (memberCount >= 2 && before === "none" && after !== "none" && othersWanting + 1 >= memberCount) {
    return memberCount === 2 ? "هر دو گفتید بریم" : "همه گفتید بریم";
  }
  return null;
}
