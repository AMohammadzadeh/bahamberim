// DESIGN.md color.type and color.list: each place type and each list gets one Radix scale, by position.
// The three default types come first (restaurant, café, sights), so they get orange, amber and teal;
// types the members add take the next scale. Never grey, tomato or crimson: those carry other meanings.

const TYPE_SCALES = ["orange", "amber", "teal", "plum", "iris", "grass", "cyan", "jade"] as const;
const LIST_SCALES = ["plum", "iris", "grass", "cyan", "jade"] as const;

export type Scale = (typeof TYPE_SCALES)[number];

/** The scale of a type, from its place in the list's ordered types. Unknown or no type: null (neutral grey). */
export function typeScale(types: readonly { id: string }[], typeId: string | null | undefined): Scale | null {
  if (!typeId) return null;
  const i = types.findIndex((t) => t.id === typeId);
  return i < 0 ? null : TYPE_SCALES[i % TYPE_SCALES.length];
}

/** The scale of a list, from its place among the person's lists. */
export function listScale(index: number): Scale {
  return LIST_SCALES[index % LIST_SCALES.length];
}

/** Inline style for a tint: step 3 background, step 11 icon or text (DESIGN.md color.steps). */
export function tintStyle(scale: Scale | null): { background: string; color: string } {
  return scale ? { background: `var(--${scale}-3)`, color: `var(--${scale}-11)` } : { background: "var(--mauve-3)", color: "var(--mauve-11)" };
}
