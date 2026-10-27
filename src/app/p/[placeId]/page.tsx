import type { Metadata } from "next";
import { IconLink, IconPin } from "@/components/icons";
import { MiniMapBlock } from "./mini-map-block";
import { Avatar, Card, PageHeader, Screen, Tag, TextLink } from "@/components/ui";
import { PRIORITY_LABEL, timeAgo } from "@/lib/format";
import { loadPlacePage } from "@/lib/place-page";
import { PlaceActions } from "./place-actions";
import { VisitList } from "./visit-list";

export const metadata: Metadata = { title: "جزئیات جا" };

function linkLabel(url: string): { title: string; host: string } {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const known: Record<string, string> = {
      "instagram.com": "پست یا ریل اینستاگرام",
      "youtube.com": "ویدیوی یوتیوب",
      "youtu.be": "ویدیوی یوتیوب",
      "t.me": "پیام تلگرام",
    };
    return { title: known[host] ?? "لینک اصلی", host };
  } catch {
    return { title: "لینک اصلی", host: url };
  }
}

export default async function PlacePage({ params }: PageProps<"/p/[placeId]">) {
  const { placeId } = await params;
  const { details } = await loadPlacePage(placeId);
  const { place } = details;
  const listHref = `/l/${place.listId}`;
  const located = place.lat != null && place.lng != null;
  const done = place.status === "done";
  const link = place.sourceUrl ? linkLabel(place.sourceUrl) : null;

  return (
    <Screen>
      <PageHeader title={place.name} backHref={listHref} />

      {located ? (
        <MiniMapBlock lat={place.lat as number} lng={place.lng as number} />
      ) : (
        <Card className="flex items-center gap-3 px-4 py-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-chip text-chip-ink">
            <IconPin size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">موقعیت روی نقشه ثبت نشده</p>
            {details.can.edit ? <TextLink href={`/p/${place.id}/location`} tone="accent">افزودن موقعیت</TextLink> : null}
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {details.typeName ? <Tag>{details.typeName}</Tag> : null}
        <Tag tone={place.priority === "high" ? "accent" : "chip"}>
          {place.priority === "high" ? "اولویت بالا" : `اولویت ${PRIORITY_LABEL[place.priority]}`}
        </Tag>
        <Tag tone={done ? "ok" : "butter"}>{done ? "رفتیم ✓" : "هنوز نرفتیم"}</Tag>
      </div>

      {place.address || place.city ? (
        <p className="flex items-center gap-2 px-1 text-[15px] font-medium">
          <IconPin size={18} className="shrink-0 text-accent" />
          {[place.address, place.city].filter(Boolean).join("، ")}
        </p>
      ) : null}

      {place.note ? (
        <Card className="flex flex-col gap-3 p-4">
          <p className="text-xs font-medium text-sub">یادداشت</p>
          <p className="whitespace-pre-line text-base leading-7">{place.note}</p>
          <p className="flex items-center gap-2 text-xs text-sub">
            <Avatar name={details.addedByName} size={22} tone="accent" />
            اضافه شده توسط {details.addedByName ?? "یکی از اعضا"} · {timeAgo(place.createdAt)}
          </p>
        </Card>
      ) : (
        <p className="px-1 text-xs text-sub">
          اضافه شده توسط {details.addedByName ?? "یکی از اعضا"} · {timeAgo(place.createdAt)}
        </p>
      )}

      {link && place.sourceUrl ? (
        <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
          <Card className="flex items-center gap-3.5 p-3.5 active:scale-[0.99]">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-chip text-chip-ink">
              <IconLink size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">{link.title}</span>
              <span dir="ltr" className="block truncate text-start text-xs text-sub">
                {link.host}
              </span>
            </span>
          </Card>
        </a>
      ) : null}

      <VisitList
        placeId={place.id}
        placeName={place.name}
        canEdit={details.can.visit}
        visits={details.visits.map((v) => ({
          id: v.id,
          visitedOn: v.visitedOn,
          rating: v.rating,
          note: v.note,
          goAgain: v.goAgain,
          byName: v.byName,
        }))}
      />

      <PlaceActions
        placeId={place.id}
        listId={place.listId}
        name={place.name}
        status={place.status}
        lat={place.lat}
        lng={place.lng}
        can={details.can}
      />
    </Screen>
  );
}
