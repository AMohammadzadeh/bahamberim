import type { CSSProperties } from "react";
import { fa } from "@/lib/format";
import type { PersonScale } from "@/lib/people";
import { IconPlus } from "./icons";
import { cx } from "./ui";

export type SeatSize = 24 | 40;

// Round 7 `Seat/row` (24) and `Seat/person` (40): ring, gap, disc and initial size for the strong level.
const METRICS = {
  24: { ring: 1.5, gap: 1.5, font: 12, countFont: 11, outline: 1.5 },
  40: { ring: 2, gap: 2, font: 17, countFont: 14, outline: 2 },
} as const;

const base = "grid shrink-0 place-items-center rounded-full font-semibold leading-none";

/**
 * A person's seat (DESIGN.md glyph.initial, people): their initial in their own colour.
 * «بریم» = filled step 3 with the step 11 initial · «حتماً بریم» = a solid step 11 disc with the page-colour initial,
 * a page-colour gap and a second step 11 ring, so strength never rests on colour alone. A page-colour outline
 * separates overlapping seats.
 */
export function Seat({
  size,
  scale,
  initial,
  strong,
  className,
}: {
  size: SeatSize;
  scale: PersonScale;
  initial: string;
  strong?: boolean;
  className?: string;
}) {
  const m = METRICS[size];
  const style: CSSProperties = strong
    ? {
        width: size,
        height: size,
        fontSize: m.font,
        padding: m.gap,
        border: `${m.ring}px solid var(--${scale}-11)`,
        background: `var(--${scale}-11)`,
        backgroundClip: "content-box",
        color: "var(--color-page)",
        boxShadow: `0 0 0 ${m.outline}px var(--color-page)`,
      }
    : {
        width: size,
        height: size,
        fontSize: m.font,
        background: `var(--${scale}-3)`,
        color: `var(--${scale}-11)`,
        boxShadow: `0 0 0 ${m.outline}px var(--color-page)`,
      };
  return (
    <span className={cx(base, className)} style={style} aria-hidden>
      {initial}
    </span>
  );
}

/** Your own empty seat: a dashed grey ring with your initial (or a plus, for the header's invite seat). */
export function EmptySeat({ size, initial, className }: { size: SeatSize; initial: string | null; className?: string }) {
  return (
    <span
      className={cx(base, "border-[1.5px] border-dashed border-sub text-sub", className)}
      style={{ width: size, height: size, fontSize: METRICS[size].font }}
      aria-hidden
    >
      {initial ?? <IconPlus size={Math.round(size * 0.55)} />}
    </span>
  );
}

/** «+N» for the members not drawn; «+» stays on the left of the digit. */
export function CountSeat({ size, count }: { size: SeatSize; count: number }) {
  return (
    <span
      dir="ltr"
      className={cx(base, "bg-fill text-sub tabular-nums")}
      style={{ width: size, height: size, fontSize: METRICS[size].countFont, boxShadow: `0 0 0 ${METRICS[size].outline}px var(--color-page)` }}
      aria-hidden
    >
      +{fa(count)}
    </span>
  );
}
