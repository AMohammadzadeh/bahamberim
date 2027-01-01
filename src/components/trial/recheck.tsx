"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Read-only surfaces can take a fresh server decision. Never interrupt an editor or replay a write. */
export function RecheckTrial() {
  const router = useRouter();
  useEffect(() => {
    function check() {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (document.querySelector('dialog[open], [aria-busy="true"], input:focus, textarea:focus')) return;
      router.refresh();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) check();
    }
    window.addEventListener("pageshow", restore);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);
  return null;
}
