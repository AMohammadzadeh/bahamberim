"use client";

import { type ComponentProps, type KeyboardEvent, type ReactNode, useId, useLayoutEffect, useRef } from "react";

let openModals = 0;
let previousOverflow = "";

type ModalProps = Pick<ComponentProps<"dialog">, "aria-label" | "aria-labelledby" | "role"> & {
  onClose: () => void;
  className: string;
  children: ReactNode;
};

function tabStops(dialog: HTMLDialogElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
  )).filter((element) =>
    element.tabIndex >= 0 && !element.matches(":disabled") &&
    element.closest("dialog") === dialog && !element.closest("[inert]") &&
    element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden",
  );
}

/** showModal makes the background inert and remembers the opener, including for nested modals. */
function Modal({ onClose, className, children, ...label }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    // React autofocus runs before showModal. A scrollable panel can then win native
    // initial focus, so fall back to the first control when no control received it.
    const controls = tabStops(dialog);
    if (!controls.some((element) => element === document.activeElement)) {
      (controls[0] ?? dialog).focus();
    }
    if (openModals++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      // Close while still connected: removing an open dialog alone does not restore focus.
      // React tears down parents first; unwind nested native dialogs before their parent.
      Array.from(dialog.querySelectorAll<HTMLDialogElement>("dialog[open]"))
        .reverse().forEach((child) => child.close());
      dialog.close();
      if (--openModals === 0) document.body.style.overflow = previousOverflow;
    };
  }, []);

  function wrapFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    // A nested modal owns its keyboard events, even when rendered inside this one.
    event.stopPropagation();
    const dialog = event.currentTarget;
    const controls = tabStops(dialog);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!first || !last) {
      event.preventDefault();
      dialog.focus();
    } else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      {...label}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onKeyDown={wrapFocus}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-transparent open:flex ${className}`}
    >
      {children}
      <button type="button" aria-label="بستن" tabIndex={-1} onClick={onClose} className="fade-enter absolute inset-0 cursor-default bg-ink/40" />
    </dialog>
  );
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
  if (!open) return null;
  return (
    <Modal onClose={onClose} aria-labelledby={title ? titleId : undefined} className="items-end justify-center">
      <div className="sheet-enter relative z-10 flex max-h-[90dvh] w-full max-w-[430px] flex-col gap-4 overflow-y-auto rounded-t-[10px] bg-page px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-5">
        {title ? <h2 id={titleId} className="text-[17px] font-semibold">{title}</h2> : null}
        {children}
      </div>
    </Modal>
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
  if (!open) return null;
  return (
    <Modal onClose={onClose} role="alertdialog" aria-label={label} className="items-center justify-center px-6">
      <div className="fade-enter relative z-10 flex w-full max-w-[342px] flex-col items-center gap-3 rounded-[10px] bg-page px-[22px] py-6 text-center">
        {children}
      </div>
    </Modal>
  );
}
