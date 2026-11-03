import type { Role } from "@/lib/db/schema";

/**
 * When to suggest installing the app (issue #136). Pure rules; the browser side lives in
 * src/components/install-prompt.tsx and stores this memory per device in localStorage.
 *
 * - First showing: after the person added a place or joined a list, or on a second, different day.
 * - After «×»: one more showing, no sooner than 14 days later; after a second «×», never again.
 */

export const INSTALL_MEMORY_KEY = "bahamberim:install-prompt";

const RE_OFFER_AFTER_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_DISMISSALS = 2;

export interface InstallMemory {
  /** local calendar day (YYYY-MM-DD) of the first visit to My lists */
  firstDay: string | null;
  /** opened My lists on a later day than firstDay */
  returned: boolean;
  dismissals: number;
  lastDismissedAt: number | null;
}

export const EMPTY_MEMORY: InstallMemory = { firstDay: null, returned: false, dismissals: 0, lastDismissedAt: null };

export function recordVisit(memory: InstallMemory, day: string): InstallMemory {
  if (memory.firstDay === null) return { ...memory, firstDay: day };
  if (memory.firstDay !== day && !memory.returned) return { ...memory, returned: true };
  return memory;
}

export function dismissInstall(memory: InstallMemory, now: number): InstallMemory {
  return { ...memory, dismissals: memory.dismissals + 1, lastDismissedAt: now };
}

export function shouldOfferInstall(memory: InstallMemory, { engaged, now }: { engaged: boolean; now: number }): boolean {
  if (memory.firstDay === null) return false; // this visit has not been counted yet
  if (memory.dismissals >= MAX_DISMISSALS) return false;
  if (memory.dismissals > 0 && memory.lastDismissedAt !== null && now - memory.lastDismissedAt < RE_OFFER_AFTER_MS) return false;
  return engaged || memory.returned;
}

/** Added a place to any list, or belongs to a list someone else made. */
export function hasEngaged(lists: { role: Role; placeCount: number }[]): boolean {
  return lists.some((l) => l.placeCount > 0 || l.role !== "creator");
}

export function parseMemory(raw: string | null): InstallMemory {
  if (!raw) return EMPTY_MEMORY;
  try {
    const v = JSON.parse(raw) as Partial<InstallMemory>;
    const valid =
      (v.firstDay === null || typeof v.firstDay === "string") &&
      typeof v.returned === "boolean" &&
      typeof v.dismissals === "number" &&
      (v.lastDismissedAt === null || typeof v.lastDismissedAt === "number");
    return valid ? (v as InstallMemory) : EMPTY_MEMORY;
  } catch {
    return EMPTY_MEMORY;
  }
}
