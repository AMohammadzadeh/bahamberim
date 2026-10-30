import Link from "next/link";
import type { PlaceCard } from "@/lib/core/places";
import { formatKm } from "@/lib/format";
import { type Scale, tintStyle } from "@/lib/type-colors";
import { TypeIcon } from "./icons";
import { PriorityMarker } from "./ui";

/** The 60 px type circle: the type's own colour (DESIGN.md row.glyph, color.type). */
export function PlaceThumb({ icon, scale, size = 60 }: { icon: string | null; scale: Scale | null; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, ...tintStyle(scale) }} aria-hidden>
      <TypeIcon icon={icon} size={Math.round(size * 0.43)} />
    </span>
  );
}

/**
 * One place as a flat 76 px row, mirrored from Telegram's chat list (DESIGN.md row anatomy):
 * glyph on the right · line 1: name and distance · line 2: type · city and, only when high, the priority marker.
 * The hairline starts at the text edge.
 */
export function PlaceRow({ place, scale }: { place: PlaceCard; scale: Scale | null }) {
  const second = [place.typeName, place.city].filter(Boolean).join(" · ");
  const distance = place.lat == null ? "بدون موقعیت" : place.distanceKm != null ? formatKm(place.distanceKm) : null;
  return (
    <Link href={`/p/${place.id}`} className="flex h-[76px] items-center gap-2.5 ps-2.5 active:bg-fill">
      <PlaceThumb icon={place.typeIcon} scale={scale} />
      <div className="flex h-full min-w-0 flex-1 flex-col justify-center border-b-[0.67px] border-line pe-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-[17px] font-semibold">{place.name}</h3>
          {distance ? <span className="shrink-0 text-sm text-sub">{distance}</span> : null}
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[15px] text-sub">{second}</span>
          {place.priority === "high" ? <PriorityMarker className="shrink-0" /> : null}
        </div>
      </div>
    </Link>
  );
}
