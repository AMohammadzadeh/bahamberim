"use client";

import { leaveAdd } from "@/lib/add-attempt";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Layouts persist across client navigation; reconcile the server-issued session after it. */
export function SessionEvent() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    leaveAdd(pathname);
    void fetch("/api/product-events/session", { method: "POST", referrerPolicy: "origin", keepalive: true }).catch(() => {});
  }, [pathname, query]);
  return null;
}
