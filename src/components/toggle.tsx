"use client";

import { cx } from "./ui";

/** An on/off switch, 51 x 31, on = green-9, white knob (DESIGN.md toggle). "On" sits on the left in RTL. */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      dir="ltr"
      className={cx(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-60",
        checked ? "bg-toggle-on" : "bg-line",
      )}
    >
      <span
        className={cx(
          "absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white transition-all",
          checked ? "left-[22px]" : "left-[2px]",
        )}
      />
    </button>
  );
}
