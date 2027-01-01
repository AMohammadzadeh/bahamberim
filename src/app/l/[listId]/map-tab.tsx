"use client";

import Link from "next/link";
import { useState } from "react";
import { IconClose, IconExpand } from "@/components/icons";
import { PlacesMap, type MapPlace } from "@/components/map";
import { PlaceRow } from "@/components/place-card";
import type { PlaceCard } from "@/lib/core/places";
import type { Scale } from "@/lib/type-colors";

/** Accent pins: place id → the words for its accent pin (every member wants it; one-member list: «حتماً بریم»). */
export type AccentPins = Record<string, string>;

const pins = (places: PlaceCard[], accent: AccentPins): MapPlace[] =>
  places.flatMap((p) =>
    p.lat != null && p.lng != null
      ? [{ id: p.id, name: p.name, lat: p.lat, lng: p.lng, accent: accent[p.id] ? { label: accent[p.id] } : undefined }]
      : [],
  );

/** The map strip above the rows (DESIGN.md list screen): about 170 px of pins; tapping it enlarges the map. */
export function MapStrip({ places, accent, enlargeHref }: { places: PlaceCard[]; accent: AccentPins; enlargeHref: string }) {
  return (
    <div className="relative h-[170px] overflow-hidden rounded-[10px] border-[0.67px] border-line bg-fill">
      <PlacesMap places={pins(places, accent)} selectedId={null} onSelect={() => {}} className="absolute inset-0" />
      <Link href={enlargeHref} replace aria-label="نقشهٔ بزرگ" className="absolute inset-0 z-10">
        <span className="absolute start-auto end-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-page text-ink">
          <IconExpand size={18} />
        </span>
      </Link>
    </div>
  );
}

/**
 * The enlarged map: full height, the same pins, a close control; tapping a pin shows that place's row.
 */
export function MapTab({
  trial,
  places,
  scales,
  accent,
  closeHref,
}: {
  places: PlaceCard[];
  scales: Record<string, Scale | null>;
  accent: AccentPins;
  closeHref: string;
  trial?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = places.find((p) => p.id === selectedId) ?? null;
  const missing = places.filter((p) => p.lat == null).length;
  return (
    <div className="fixed inset-0 z-30 mx-auto flex max-w-[430px] flex-col bg-page">
      <div className="relative flex-1">
        <PlacesMap places={pins(places, accent)} selectedId={selectedId} onSelect={setSelectedId} className="absolute inset-0" />
        <Link
          href={closeHref}
          replace
          aria-label="بستن نقشه"
          className="absolute end-4 top-[max(1rem,env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center rounded-full bg-page text-ink"
        >
          <IconClose size={22} />
        </Link>
        {!trial && missing > 0 ? (
          <p className="absolute inset-x-4 bottom-3 z-10 rounded-[10px] bg-page px-3 py-2 text-center text-[13px] text-sub">
            {missing === 1 ? "یک جا موقعیت نداره و روی نقشه نیست" : `${missing.toLocaleString("fa-IR")} جا موقعیت ندارن و روی نقشه نیستن`}
          </p>
        ) : null}
      </div>
      {selected ? (
        <div className="border-t-[0.67px] border-line pb-[env(safe-area-inset-bottom)]">
          <PlaceRow place={selected} scale={scales[selected.id] ?? null} />
        </div>
      ) : null}
    </div>
  );
}
