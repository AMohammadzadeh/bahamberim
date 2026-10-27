import Link from "next/link";
import type { PlaceCard } from "@/lib/core/places";
import { PRIORITY_LABEL, formatKm } from "@/lib/format";
import { TypeIcon } from "./icons";
import { Card, Tag } from "./ui";

/** Alternate the thumbnail color so a column of cards doesn't look flat. */
const TONES = ["bg-butter", "bg-peach"] as const;

export function PlaceThumb({ icon, tone = 0, size = 64 }: { icon: string | null; tone?: number; size?: number }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[20px] text-accent ${TONES[tone % 2]}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <TypeIcon icon={icon} size={Math.round(size * 0.44)} />
    </span>
  );
}

export function PlaceCardItem({ place, index }: { place: PlaceCard; index: number }) {
  const meta = [place.typeName, place.distanceKm != null ? formatKm(place.distanceKm) : place.city].filter(Boolean).join(" · ");
  return (
    <Link href={`/p/${place.id}`} className="block">
      <Card className="flex items-center gap-3.5 p-3.5 transition-transform active:scale-[0.99]">
        <PlaceThumb icon={place.typeIcon} tone={index} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-bold leading-snug">{place.name}</h3>
          {meta ? <p className="truncate text-[13px] text-sub">{meta}</p> : null}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {place.status === "done" ? <Tag tone="ok">رفتیم</Tag> : null}
            <Tag tone={place.priority === "high" ? "accent" : "chip"}>
              {place.priority === "high" ? "اولویت بالا" : PRIORITY_LABEL[place.priority]}
            </Tag>
          </div>
        </div>
      </Card>
    </Link>
  );
}
