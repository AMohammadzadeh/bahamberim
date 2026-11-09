import type { BrowserEventName } from "./events";

/** The layout sets data-analytics only when Plausible is configured; otherwise nothing is sent at all. */
export function track(name: BrowserEventName): void {
  if (document.documentElement.dataset.analytics !== "on") return;
  try {
    // The server removes IDs and tokens from the path before it goes anywhere.
    navigator.sendBeacon("/api/e", JSON.stringify({ name, path: location.pathname }));
  } catch {
    // Analytics never affects a user.
  }
}
