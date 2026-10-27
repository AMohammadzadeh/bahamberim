"use client";

import { MiniMap } from "@/components/map";

export function MiniMapBlock({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="h-44 shrink-0 overflow-hidden rounded-[28px] shadow-card">
      <MiniMap lat={lat} lng={lng} />
    </div>
  );
}
