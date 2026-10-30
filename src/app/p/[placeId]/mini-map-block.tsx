"use client";

import { MiniMap } from "@/components/map";

export function MiniMapBlock({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="h-[210px] shrink-0 overflow-hidden">
      <MiniMap lat={lat} lng={lng} />
    </div>
  );
}
