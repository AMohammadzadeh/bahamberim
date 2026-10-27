"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The address the app is served from ("" while rendering on the server). */
export function useOrigin(): string {
  return useSyncExternalStore(subscribe, () => window.location.origin, () => "");
}
