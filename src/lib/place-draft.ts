/**
 * Unsaved edits on «ویرایش جا» that survive a trip to the pin screen and back (#248).
 *
 * Only the fields the person types into are kept (name, category, note, link). The location fields come back fresh
 * from the server, because the pin screen may have just changed them. The kept fields keep the snapshot they were
 * edited against, so a save after the trip is still refused when another member changed one of them (#202).
 */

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

type Kept = Pick<PlaceFormValues, "name" | "typeId" | "note" | "sourceUrl">;
export interface PlaceDraft {
  values: Kept;
  original: Kept;
}

const kept = (v: Kept): Kept => ({ name: v.name, typeId: v.typeId, note: v.note, sourceUrl: v.sourceUrl });

/**
 * The four kept fields of a stored value, or null when it is not one. Hand-written rather than zod: this runs in the
 * browser, and zod compiles its checks with `new Function`, which the app's CSP forbids (script-src has no eval).
 */
function readKept(v: unknown): Kept | null {
  if (typeof v !== "object" || v === null) return null;
  const name: unknown = Reflect.get(v, "name");
  const typeId: unknown = Reflect.get(v, "typeId");
  const note: unknown = Reflect.get(v, "note");
  const sourceUrl: unknown = Reflect.get(v, "sourceUrl");
  if (typeof name !== "string" || typeof note !== "string" || typeof sourceUrl !== "string") return null;
  if (typeId !== null && typeof typeId !== "string") return null;
  return { name, typeId, note, sourceUrl };
}

/** The draft worth keeping, or null when nothing the person types into has changed. */
export function draftOf(values: PlaceFormValues, original: PlaceFormValues): PlaceDraft | null {
  const draft = { values: kept(values), original: kept(original) };
  const changed =
    draft.values.name !== draft.original.name || draft.values.typeId !== draft.original.typeId ||
    draft.values.note !== draft.original.note || draft.values.sourceUrl !== draft.original.sourceUrl;
  return changed ? draft : null;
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
    const stored: unknown = JSON.parse(raw);
    if (typeof stored !== "object" || stored === null) return null;
    const values = readKept(Reflect.get(stored, "values"));
    const original = readKept(Reflect.get(stored, "original"));
    return values && original ? { values, original } : null;
  } catch {
    return null;
  }
}
