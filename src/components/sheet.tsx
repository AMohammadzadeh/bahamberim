"use client";

import { type ReactNode, useEffect, useId } from "react";
import { cx } from "./ui";

function useLockBodyScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [active, onClose]);
}

/** A panel that slides up from the bottom over a 40 % scrim; top corners 10, no handle (DESIGN.md sheet). */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  useLockBodyScroll(open);
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="بستن"
        tabIndex={-1}
        onClick={onClose}
        className="fade-enter absolute inset-0 cursor-default bg-ink/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className="sheet-enter relative flex max-h-[90dvh] w-full max-w-[430px] flex-col gap-4 overflow-y-auto rounded-t-[10px] bg-page px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-5"
      >
        {title ? (
          <h2 id={titleId} className="text-[17px] font-semibold">
            {title}
          </h2>
        ) : null}
        {children}
      </div>
    </div>
  );
}

/** A centered question with two answers. */
export function Dialog({
  open,
  onClose,
  children,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
}) {
  useLockBodyScroll(open);
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
      <button type="button" aria-label="بستن" tabIndex={-1} onClick={onClose} className="fade-enter absolute inset-0 cursor-default bg-ink/40" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={label}
        className={cx("fade-enter relative flex w-full max-w-[342px] flex-col items-center gap-3 rounded-[10px] bg-page px-[22px] py-6 text-center")}
      >
        {children}
      </div>
    </div>
  );
}
