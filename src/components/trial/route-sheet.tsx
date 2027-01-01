"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { IconClose } from "../icons";
import { Sheet } from "../sheet";
import styles from "./trial.module.css";

/** Keep the canonical URL (including direct entry) and the existing add-attempt observer. */
export function RouteSheet({ title, dismiss, children, focusName = false }: {
  title: string; dismiss: string; children: ReactNode; focusName?: boolean;
}) {
  const router = useRouter();
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = frame.current?.closest("dialog");
    if (!dialog) return;
    if (focusName) frame.current?.querySelector("input")?.focus();
    if (!viewport) return;
    function resize() {
      if (!dialog || !viewport) return;
      dialog.style.height = viewport.height + "px";
      dialog.style.top = viewport.offsetTop + "px";
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [focusName]);
  function close() {
    if (!frame.current?.querySelector('[aria-busy="true"]')) router.replace(dismiss);
  }
  return <Sheet open onClose={close} title={title}>
    <div ref={frame}>
      <button type="button" className={styles.close} aria-label="انصراف" onClick={close}><IconClose /></button>
      {children}
    </div>
  </Sheet>;
}
