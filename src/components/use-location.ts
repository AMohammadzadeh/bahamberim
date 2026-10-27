"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type { LatLng } from "@/lib/core/geo";

const KEY = "bb_last_location";
const CHANGED = "bb-location-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const noopSubscribe = () => () => {};

/**
 * The person's location. The last known one is remembered on this phone only (it is never
 * stored on the server) and used to sort search results; `request()` asks the browser for a fresh one.
 */
export function useLocation() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  /** true in the browser: the remembered location can only be read there */
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [status, setStatus] = useState<"idle" | "asking" | "denied" | "unavailable">("idle");

  const location = useMemo<LatLng | null>(() => {
    if (!raw) return null;
    try {
      const v = JSON.parse(raw);
      return typeof v.lat === "number" && typeof v.lng === "number" ? { lat: v.lat, lng: v.lng } : null;
    } catch {
      return null;
    }
  }, [raw]);

  const request = useCallback((): Promise<LatLng | null> => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return Promise.resolve(null);
    }
    setStatus("asking");
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setStatus("idle");
          try {
            localStorage.setItem(KEY, JSON.stringify(point));
            window.dispatchEvent(new Event(CHANGED));
          } catch {
            // private mode: just don't remember it
          }
          resolve(point);
        },
        (err) => {
          setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
      );
    });
  }, []);

  return { location, status, ready, request };
}
