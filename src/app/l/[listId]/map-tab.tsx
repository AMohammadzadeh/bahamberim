"use client";

import Link from "next/link";
import { useState } from "react";
import { PlacesMap, type MapPlace } from "@/components/map";
import { NavigateButton } from "@/components/navigate-sheet";
import { Button, Tag } from "@/components/ui";
import { VisitSheet } from "@/components/visit-sheet";
import { fa, PRIORITY_LABEL } from "@/lib/format";

export interface MapTabPlace extends MapPlace {
  typeName: string | null;
  address: string | null;
  city: string | null;
  status: "todo" | "done";
  distanceLabel: string | null;
}

/** The map view of a list: a pin per place with a location; tapping one opens its card. */
export function MapTab({ places, withoutLocation }: { places: MapTabPlace[]; withoutLocation: number }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visiting, setVisiting] = useState(false);
  const selected = places.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="flex min-h-[420px] flex-1 flex-col gap-3">
      <div className="relative min-h-[380px] flex-1 overflow-hidden rounded-[28px] shadow-card">
        <PlacesMap places={places} selectedId={selectedId} onSelect={setSelectedId} className="absolute inset-0" />
        {places.length === 0 ? (
          <p className="pointer-events-none absolute inset-x-6 top-6 rounded-2xl bg-white/90 px-4 py-3 text-center text-sm text-sub shadow-card">
            هیچ جایی با موقعیت روی نقشه توی این فیلتر نیست.
          </p>
        ) : null}
      </div>

      {withoutLocation > 0 ? (
        <p className="px-1 text-xs text-sub">{fa(withoutLocation)} جای دیگه موقعیت ثبت‌شده ندارن و روی نقشه نیستن.</p>
      ) : null}

      {selected ? (
        <div className="flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-card" role="region" aria-label={selected.name}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold">{selected.name}</h2>
              <p className="truncate text-[13px] text-sub">
                {[selected.typeName, selected.distanceLabel ?? selected.city].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Tag tone={selected.priority === "high" ? "accent" : "chip"}>{PRIORITY_LABEL[selected.priority]}</Tag>
          </div>
          <div className="flex gap-2.5">
            <NavigateButton name={selected.name} lat={selected.lat} lng={selected.lng} className="!py-3.5 text-base" />
            {selected.status === "todo" ? (
              <Button type="button" onClick={() => setVisiting(true)} className="!py-3.5 text-base">
                رفتیم
              </Button>
            ) : null}
          </div>
          <Link href={`/p/${selected.id}`} className="text-center text-sm font-medium text-accent">
            جزئیات
          </Link>
          <VisitSheet placeId={selected.id} placeName={selected.name} open={visiting} onClose={() => setVisiting(false)} />
        </div>
      ) : null}
    </div>
  );
}
