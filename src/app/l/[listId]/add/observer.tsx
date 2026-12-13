"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AddTrackingContext, type InstagramSelection } from "@/components/add-tracking";
import { finishAdd, observeAdd } from "@/lib/add-attempt";

export function AddObserver({ userId, listId, children }: { userId: string; listId: string; children: ReactNode }) {
  const path = usePathname();
  const entry = useSearchParams().get("entry");
  const empty = useRef(false);
  // One tab, one add layout. Never serialize the selection in navigation or storage.
  const selected = useRef<InstagramSelection | undefined>(undefined);
  useEffect(() => {
    if (path !== `/l/${listId}/add/form`) selected.current = undefined;
  }, [path, listId]);
  const tracker = useMemo(() => {
    const base = `/l/${listId}/add`;
    const part = path.slice(base.length + 1);
    const source = entry === "empty_state" || entry === "tab" ? entry : "other";
    function update() {
      if (document.visibilityState !== "visible" || (path !== base && !path.startsWith(base + "/"))) return;
      const step = part === "link" || part === "form" || part === "pin" ? part : empty.current ? "search_no_results" : "search";
      observeAdd(userId, listId, step, source);
    }
    return {
      update, saved: finishAdd,
      select(result?: InstagramSelection) { selected.current = result; },
      selection() { return selected.current; },
      search(noResults: boolean) {
        empty.current = noResults;
        update();
      },
    };
  }, [path, entry, userId, listId]);
  useEffect(() => {
    tracker.update();
    document.addEventListener("visibilitychange", tracker.update);
    window.addEventListener("input", tracker.update);
    return () => {
      document.removeEventListener("visibilitychange", tracker.update);
      window.removeEventListener("input", tracker.update);
    };
  }, [tracker]);
  return <AddTrackingContext value={tracker}>{children}</AddTrackingContext>;
}
