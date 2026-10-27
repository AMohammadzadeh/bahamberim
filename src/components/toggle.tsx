"use client";

import { cx } from "./ui";

/** An on/off switch. In a right-to-left page "on" sits on the left, like the Figma design. */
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
        "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60",
        checked ? "bg-accent" : "bg-line",
      )}
    >
      <span
        className={cx(
          "absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all",
          checked ? "left-[calc(100%-25px)]" : "left-[3px]",
        )}
      />
    </button>
  );
}
