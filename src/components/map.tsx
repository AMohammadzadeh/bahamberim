"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import "@neshan-maps-platform/maplibre-sdk/style.css";
import type { Map as MapLibreMap, Marker, StyleSpecification } from "maplibre-gl";
import { useEffect, useRef } from "react";
import type { LatLng } from "@/lib/core/geo";
import { cx } from "./ui";

/**
 * NEXT_PUBLIC_MAP_PROVIDER=neshan draws Neshan's map (needs NEXT_PUBLIC_NESHAN_MAP_KEY, a website key
 * from platform.neshan.org; it is sent with every tile request, so it is public by design). Without
 * both, the OpenStreetMap tiles below are used.
 */
const NESHAN_KEY = process.env.NEXT_PUBLIC_NESHAN_MAP_KEY;
const USE_NESHAN = process.env.NEXT_PUBLIC_MAP_PROVIDER === "neshan" && Boolean(NESHAN_KEY);
const NESHAN_STYLE = "https://static.neshan.org/sdk/maplibre/styles/light.json";

/**
 * Tiles come from NEXT_PUBLIC_TILE_URL. The default is the public OpenStreetMap server, fine for
 * trying the app; for real use point it at our own tile server (see the README) so we don't
 * depend on, or load, a free community service.
 */
const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TEHRAN: LatLng = { lat: 35.6892, lng: 51.389 };

// The credit OpenStreetMap's licence requires; shown on every map.
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

function mapStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      base: { type: "raster", tiles: [TILE_URL], tileSize: 256, maxzoom: 19, attribution: ATTRIBUTION },
    },
    layers: [{ id: "base", type: "raster", source: "base", paint: { "raster-saturation": -0.25, "raster-brightness-min": 0.05 } }],
  };
}

interface MapOptions {
  center: LatLng;
  zoom: number;
  interactive?: boolean;
}

/** Creates the MapLibre map inside the element and removes it when the component goes away. */
function useMap(
  container: React.RefObject<HTMLDivElement | null>,
  options: MapOptions,
  onReady: (map: MapLibreMap, lib: typeof import("maplibre-gl")) => void | (() => void),
) {
  const readyRef = useRef(onReady);
  const optionsRef = useRef(options);

  useEffect(() => {
    readyRef.current = onReady;
  });

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | undefined;
    let cleanup: void | (() => void);
    (async () => {
      // Neshan's package bundles its own MapLibre and is only downloaded when it is selected
      const lib: typeof import("maplibre-gl") = USE_NESHAN
        ? ((await import("@neshan-maps-platform/maplibre-sdk")).default as unknown as typeof import("maplibre-gl"))
        : await import("maplibre-gl");
      // the worker file is served from public/ (copied there after install)
      if (!USE_NESHAN) lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (disposed || !container.current) return;
      const o = optionsRef.current;
      map = new lib.Map({
        container: container.current,
        style: USE_NESHAN ? NESHAN_STYLE : mapStyle(),
        ...(USE_NESHAN ? { apiKey: NESHAN_KEY } : {}),
        center: [o.center.lng, o.center.lat],
        zoom: o.zoom,
        interactive: o.interactive ?? true,
        attributionControl: { compact: true },
        // keep the page scrollable on a phone: one finger scrolls, two fingers move the map
        cooperativeGestures: false,
      });
      map.on("load", () => {
        if (!disposed && map) cleanup = readyRef.current(map, lib);
      });
    })();
    return () => {
      disposed = true;
      if (typeof cleanup === "function") cleanup();
      map?.remove();
    };
  }, [container]);
}

export interface MapPlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
  priority: "low" | "normal" | "high";
}

/** The pin glyph inside a marker, built with DOM calls (no HTML strings). */
function pinIcon(): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M12 21s7-6.2 7-11.2a7 7 0 1 0-14 0C5 14.8 12 21 12 21z");
  const dot = document.createElementNS(ns, "circle");
  dot.setAttribute("cx", "12");
  dot.setAttribute("cy", "9.8");
  dot.setAttribute("r", "2.4");
  svg.append(path, dot);
  return svg;
}

function markerElement(place: MapPlace, selected: boolean): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", place.name);
  const size = selected ? 44 : 34;
  Object.assign(el.style, {
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "999px",
    background: place.priority === "high" ? "#e8553d" : "#ffffff",
    color: place.priority === "high" ? "#ffffff" : "#e8553d",
    border: `${selected ? 4 : 3}px solid ${selected ? "#2b1b14" : "#ffffff"}`,
    boxShadow: "0 3px 10px rgba(43,27,20,0.3)",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    padding: "0",
  } satisfies Partial<CSSStyleDeclaration>);
  el.appendChild(pinIcon());
  return el;
}

/** Pins for the places of a list. Tapping one selects it. */
export function PlacesMap({
  places,
  selectedId,
  onSelect,
  className,
}: {
  places: MapPlace[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const markers = useRef<Map<string, Marker>>(new Map());
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const placesRef = useRef(places);
  const selectedRef = useRef(selectedId);
  const onSelectRef = useRef(onSelect);

  // keep the latest values where the map's own callbacks can read them
  useEffect(() => {
    placesRef.current = places;
    selectedRef.current = selectedId;
    onSelectRef.current = onSelect;
  });

  function draw() {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    for (const p of placesRef.current) {
      const el = markerElement(p, p.id === selectedRef.current);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectRef.current(p.id);
      });
      markers.current.set(p.id, new lib.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));
    }
  }

  useMap(container, { center: places[0] ?? TEHRAN, zoom: 11 }, (map, lib) => {
    mapRef.current = map;
    libRef.current = lib;
    draw();
    const list = placesRef.current;
    if (list.length === 1) map.jumpTo({ center: [list[0].lng, list[0].lat], zoom: 15 });
    else if (list.length > 1) {
      const bounds = new lib.LngLatBounds();
      list.forEach((p) => bounds.extend([p.lng, p.lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 0 });
    }
    return () => {
      markers.current.forEach((m) => m.remove());
      mapRef.current = null;
    };
  });

  useEffect(draw, [places, selectedId]);

  useEffect(() => {
    const p = places.find((x) => x.id === selectedId);
    if (p && mapRef.current) mapRef.current.easeTo({ center: [p.lng, p.lat], duration: 300 });
  }, [selectedId, places]);

  return (
    <div className={cx("h-full w-full", className ?? "relative")}>
      {/* inline style: MapLibre's own stylesheet sets position: relative on its container */}
      <div ref={container} style={{ position: "absolute", inset: 0 }} role="application" aria-label="نقشه‌ی جاها" />
    </div>
  );
}

/** A small, fixed map with one pin. */
export function MiniMap({ lat, lng, className }: { lat: number; lng: number; className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  useMap(container, { center: { lat, lng }, zoom: 15, interactive: false }, (map, lib) => {
    const marker = new lib.Marker({ element: markerElement({ id: "p", name: "", lat, lng, priority: "high" }, true) }).setLngLat([lng, lat]).addTo(map);
    return () => marker.remove();
  });
  return (
    <div className={cx("h-full w-full", className ?? "relative")} aria-hidden>
      <div ref={container} style={{ position: "absolute", inset: 0 }} />
    </div>
  );
}

/**
 * The pin screen: the map moves under a pin that stays in the middle, and `onMove` reports
 * the point under the pin once the map stops.
 */
export function PinPicker({
  initial,
  zoom = 16,
  onMove,
  target,
  className,
}: {
  initial: LatLng | null;
  zoom?: number;
  onMove: (point: LatLng) => void;
  /** move the map here (for example to the person's own location) */
  target?: LatLng | null;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  });

  useMap(container, { center: initial ?? TEHRAN, zoom: initial ? zoom : 12 }, (map) => {
    mapRef.current = map;
    const report = () => {
      const c = map.getCenter();
      onMoveRef.current({ lat: c.lat, lng: c.lng });
    };
    map.on("moveend", report);
    report();
    return () => {
      map.off("moveend", report);
      mapRef.current = null;
    };
  });

  useEffect(() => {
    if (target && mapRef.current) mapRef.current.easeTo({ center: [target.lng, target.lat], zoom: Math.max(mapRef.current.getZoom(), 15), duration: 500 });
  }, [target]);

  return (
    <div className={cx("h-full w-full", className ?? "relative")}>
      <div ref={container} style={{ position: "absolute", inset: 0 }} role="application" aria-label="نقشه؛ برای انتخاب مکان، نقشه رو زیر پین جابه‌جا کن" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full" aria-hidden>
        <div className="grid h-12 w-12 place-items-center rounded-full border-4 border-white bg-accent text-white shadow-card">
          <span className="h-2.5 w-2.5 rounded-full bg-white" />
        </div>
        <div className="mx-auto h-2 w-5 -translate-y-0.5 rounded-full bg-ink/25 blur-[1px]" />
      </div>
    </div>
  );
}
