"use client";

import { checkpointAdd, leaveAdd } from "@/lib/add-attempt";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Layouts persist across client navigation; reconcile the server-issued session after it. */
export function SessionEvent() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    const restore = () => leaveAdd(pathname);
    restore();
    window.addEventListener("pagehide", checkpointAdd);
    window.addEventListener("pageshow", restore);
    void fetch("/api/product-events/session", { method: "POST", referrerPolicy: "origin", keepalive: true }).catch(() => {});
    return () => {
      window.removeEventListener("pagehide", checkpointAdd);
      window.removeEventListener("pageshow", restore);
    };
  }, [pathname, query]);
  return null;
}
