/**
 * Unsaved edits on «ویرایش جا» that survive a trip to the pin screen and back (#248).
 *
 * Only the fields the person types into are kept (name, category, note, link). The location fields come back fresh
 * from the server, because the pin screen may have just changed them. The kept fields keep the snapshot they were
 * edited against, so a save after the trip is still refused when another member changed one of them (#202).
 */
import { z } from "zod";

export interface PlaceFormValues {
  name: string;
  city: string;
  address: string;
  typeId: string | null;
  note: string;
  sourceUrl: string;
  lat: number | null;
  lng: number | null;
}

/** The pin screen opened from «ویرایش جا»: its back and save return to the edit page. */
export const pinFromEdit = (placeId: string) => `/p/${placeId}/location?from=edit`;
/** Whether the pin screen's query says it was opened by {@link pinFromEdit}. */
export const openedFromEdit = (from: unknown) => from === "edit";

// zod objects drop unknown keys, so a draft carries only these four fields
const keptSchema = z.object({ name: z.string(), typeId: z.string().nullable(), note: z.string(), sourceUrl: z.string() });
type Kept = z.infer<typeof keptSchema>;
const draftSchema = z.object({ values: keptSchema, original: keptSchema });
export type PlaceDraft = z.infer<typeof draftSchema>;

/** The draft worth keeping, or null when nothing the person types into has changed. */
export function draftOf(values: PlaceFormValues, original: PlaceFormValues): PlaceDraft | null {
  const kept = { values: keptSchema.parse(values), original: keptSchema.parse(original) };
  const changed = (Object.keys(kept.values) as (keyof Kept)[]).some((k) => kept.values[k] !== kept.original[k]);
  return changed ? kept : null;
}

/** The form's values and snapshot after coming back: fresh location fields, kept typed fields. */
export function resumeDraft(fresh: PlaceFormValues, draft: PlaceDraft): { values: PlaceFormValues; original: PlaceFormValues } {
  return { values: { ...fresh, ...draft.values }, original: { ...fresh, ...draft.original } };
}

const key = (placeId: string) => `bahamberim:place-draft:${placeId}`;

/** Remembers the draft for this tab only and returns what was stored; storage that is blocked or full just loses it. */
export function keepDraft(storage: Pick<Storage, "setItem" | "removeItem"> | undefined, placeId: string, draft: PlaceDraft | null): string | null {
  try {
    if (!draft) {
      storage?.removeItem(key(placeId));
      return null;
    }
    const raw = JSON.stringify(draft);
    storage?.setItem(key(placeId), raw);
    return raw;
  } catch {
    return null; // nothing kept then
  }
}

/** The kept draft as stored (a stable string, so it can be a React external-store snapshot), or null. */
export function readDraft(storage: Pick<Storage, "getItem"> | undefined, placeId: string): string | null {
  try {
    return storage?.getItem(key(placeId)) ?? null;
  } catch {
    return null;
  }
}

/** A stored draft, or null when it is missing or not one. */
export function parseDraft(raw: string | null): PlaceDraft | null {
  if (!raw) return null;
  try {
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
