"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/analytics/browser";
import type { BrowserEventName } from "@/lib/analytics/events";

/** One pageview per path, including moves inside the app. */
export function PageviewTracker() {
  const pathname = usePathname();
  useEffect(() => track("pageview"), [pathname]);
  return null;
}

/** Reports that a screen was really shown. Runs in the browser, so link-preview bots do not count. */
export function TrackOnShow({ event }: { event: BrowserEventName }) {
  useEffect(() => track(event), [event]);
  return null;
}
