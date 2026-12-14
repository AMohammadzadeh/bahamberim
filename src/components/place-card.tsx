import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { PlaceCard } from "@/lib/core/places";
import { formatKm } from "@/lib/format";
import { type Scale, tintStyle } from "@/lib/type-colors";
import { IconInstagram, TypeIcon } from "./icons";

export function InstagramMark({ children }: { children: ReactNode }) {
  return (
    <span className="relative shrink-0">
      {children}
      <span role="img" aria-label="از اینستاگرام" className="absolute -bottom-0.5 -left-0.5 rounded-[7px] bg-page p-0.5 text-ink">
        <IconInstagram size={18} />
      </span>
    </span>
  );
}

/** The 60 px type circle: the type's own colour (DESIGN.md row.glyph, color.type). */
export function PlaceThumb({ icon, scale, cover, size = 60 }: { cover?: string | null; icon: string | null; scale: Scale | null; size?: number }) {
  if (cover?.startsWith("data:image/webp;base64,")) {
    return <Image alt="" src={cover} unoptimized width={size} height={size} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, ...tintStyle(scale) }} aria-hidden>
      <TypeIcon icon={icon} size={Math.round(size * 0.43)} />
    </span>
  );
}

/**
 * One place as a flat 76 px row, mirrored from Telegram's chat list (DESIGN.md row anatomy):
 * glyph on the right · line 1: name and distance · line 2: type · city and, at the left edge under the distance,
 * the members' seats (`wants`). The whole row opens the place: its link is stretched over the row, and the seat
 * button sits above it as a sibling, never inside the link. The hairline starts at the text edge.
 */
export function PlaceRow({ place, scale, wants, imported, cover }: { cover?: string | null; imported?: boolean; place: PlaceCard; scale: Scale | null; wants?: ReactNode }) {
  const thumb = <PlaceThumb cover={imported ? cover : null} icon={place.typeIcon} scale={scale} />;
  const second = [place.typeName, place.city].filter(Boolean).join(" · ");
  const distance = place.lat == null ? "بدون موقعیت" : place.distanceKm != null ? formatKm(place.distanceKm) : null;
  return (
    <div className="relative flex h-[76px] items-center gap-2.5 ps-2.5 has-[a:active]:bg-fill">
      {imported ? <InstagramMark>{thumb}</InstagramMark> : thumb}
      <div className="flex h-full min-w-0 flex-1 flex-col justify-center border-b-[0.67px] border-line pe-2.5">
        <div className="flex h-[25px] items-baseline justify-between gap-3">
          <h3 className="min-w-0 truncate text-[17px] font-semibold">
            <Link href={`/p/${place.id}`} className="after:absolute after:inset-0 after:content-['']">
              {place.name}
            </Link>
          </h3>
          {distance ? <span className="shrink-0 text-sm text-sub">{distance}</span> : null}
        </div>
        <div className="flex h-6 items-center justify-between gap-3">
          <span className="truncate text-[15px] text-sub">{second}</span>
          {wants}
        </div>
      </div>
    </div>
  );
}
