"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Layouts persist across client navigation; reconcile the server-issued session after it. */
export function SessionEvent() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    void fetch("/api/product-events/session", { method: "POST", keepalive: true }).catch(() => {});
  }, [pathname, query]);
  return null;
}
