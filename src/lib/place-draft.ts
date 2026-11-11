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

const KEPT = ["name", "typeId", "note", "sourceUrl"] as const;
type Kept = Pick<PlaceFormValues, (typeof KEPT)[number]>;

export interface PlaceDraft {
  values: Kept;
  original: Kept;
}

const pick = (v: Kept): Kept => ({ name: v.name, typeId: v.typeId, note: v.note, sourceUrl: v.sourceUrl });

/** The draft worth keeping, or null when nothing the person types into has changed. */
export function draftOf(values: PlaceFormValues, original: PlaceFormValues): PlaceDraft | null {
  const changed = KEPT.some((k) => values[k] !== original[k]);
  return changed ? { values: pick(values), original: pick(original) } : null;
}

/** The form's values and snapshot after coming back: fresh location fields, kept typed fields. */
export function resumeDraft(fresh: PlaceFormValues, draft: PlaceDraft): { values: PlaceFormValues; original: PlaceFormValues } {
  return { values: { ...fresh, ...draft.values }, original: { ...fresh, ...draft.original } };
}

const key = (placeId: string) => `bahamberim:place-draft:${placeId}`;

function isKept(v: unknown): v is Kept {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.name === "string" && typeof o.note === "string" && typeof o.sourceUrl === "string" &&
    (o.typeId === null || typeof o.typeId === "string");
}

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
    const d = JSON.parse(raw) as Partial<PlaceDraft> | null;
    return d && isKept(d.values) && isKept(d.original) ? { values: pick(d.values), original: pick(d.original) } : null;
  } catch {
    return null;
  }
}
