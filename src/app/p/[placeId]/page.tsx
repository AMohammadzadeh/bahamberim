import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IconChevronLeft, IconChevronRight, IconLink, IconPin } from "@/components/icons";
import { Avatar, Screen, TextLink } from "@/components/ui";
import { DetailsWants, WantsProvider } from "@/components/wants";
import { listWants } from "@/lib/core/wants";
import { timeAgo } from "@/lib/format";
import { loadPlacePage } from "@/lib/place-page";
import { loadWantsView } from "@/lib/wants-view";
import Link from "next/link";
import { MiniMapBlock } from "./mini-map-block";
import { PlaceActions } from "./place-actions";
import { VisitList } from "./visit-list";

export const metadata: Metadata = { title: "جزئیات جا" };

/** A detail row: grey icon on the right, content, hairline from the text edge (Telegram settings row). */
function InfoRow({ icon, children, href }: { icon: ReactNode; children: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="grid w-6 shrink-0 place-items-center text-sub">{icon}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2 border-b-[0.67px] border-line py-3">
        <div className="min-w-0 flex-1">{children}</div>
        {href ? <IconChevronLeft size={18} className="shrink-0 text-sub" /> : null}
      </div>
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-4 active:bg-fill">
      {body}
    </a>
  ) : (
    <div className="flex items-center gap-4">{body}</div>
  );
}

/** Shows the saved link's address only (copy pass: no claim about what the page is). */
function linkHost(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 1 ? "/…" : "";
    return u.hostname.replace(/^www\./, "") + path;
  } catch {
    return url;
  }
}

/** Place details (DESIGN.md): name first; map strip, status, the members' seats and words, address; note, added-by, link; actions. */
export default async function PlacePage({ params }: PageProps<"/p/[placeId]">) {
  const { placeId } = await params;
  const { user, db, details } = await loadPlacePage(placeId);
  const { place } = details;
  const [view, wantRead] = await Promise.all([loadWantsView(db, user.id, place.listId), listWants(db, user.id, place.listId)]);
  const want = wantRead.byPlace.get(place.id) ?? { members: [], score: 0, everyone: false };
  const current = view.current(place.id, place.status, want);
  const listHref = `/l/${place.listId}`;
  const located = place.lat != null && place.lng != null;
  const done = place.status === "done";
  const back = (
    <Link href={listHref} aria-label="بازگشت" className="grid h-10 w-10 place-items-center rounded-full bg-page text-ink">
      <IconChevronRight size={24} />
    </Link>
  );

  return (
    <Screen className="gap-0 pb-0">
      {located ? (
        <div className="relative -mx-4 -mt-[max(0.5rem,env(safe-area-inset-top))]">
          <MiniMapBlock lat={place.lat as number} lng={place.lng as number} />
          <div className="absolute start-4 top-[max(1rem,env(safe-area-inset-top))]">{back}</div>
        </div>
      ) : (
        <div className="-mx-2 flex h-11 items-center">{back}</div>
      )}

      <div className="flex flex-col gap-1 pt-4">
        <h1 className="text-[28px] font-semibold leading-snug">{place.name}</h1>
        <p className="text-[15px] text-sub">{[details.typeName, done ? "رفتیم" : "هنوز نرفتیم"].filter(Boolean).join(" · ")}</p>
      </div>

      {current ? (
        <WantsProvider
          boot={{
            listId: place.listId,
            memberCount: view.memberCount,
            me: { name: view.me.name, scale: view.me.scale },
            places: { [place.id]: current },
            cueOrder: [],
            lift: 100,
          }}
        >
          <DetailsWants placeId={place.id} placeName={place.name} others={view.others(want, place.createdBy)} />
        </WantsProvider>
      ) : null}

      <div className="mt-3 flex flex-col">
        {place.address || place.city ? (
          <InfoRow icon={<IconPin size={20} />}>
            <p className="text-[17px]">{[place.address, place.city].filter(Boolean).join("، ")}</p>
          </InfoRow>
        ) : null}
        {!located && details.can.edit ? (
          <InfoRow icon={<IconPin size={20} />}>
            <p className="text-[15px] text-sub">موقعیت روی نقشه ثبت نشده</p>
            <TextLink href={`/p/${place.id}/location`} className="mx-0 px-0 text-start">
              افزودن موقعیت
            </TextLink>
          </InfoRow>
        ) : null}
      </div>

      <section className="flex flex-col gap-1.5 pt-4">
        {place.note ? (
          <>
            <h2 className="text-[13px] text-sub">یادداشت</h2>
            <p className="whitespace-pre-line text-[17px] leading-7">{place.note}</p>
          </>
        ) : null}
        <p className="flex items-center gap-2 text-[13px] text-sub">
          <Avatar name={details.addedByName} size={22} scale={view.colourOf(place.createdBy)} />
          {details.addedByName ?? "یکی از اعضا"} اضافه کرده · {timeAgo(place.createdAt)}
        </p>
      </section>

      {place.sourceUrl ? (
        <div className="pt-3">
          <InfoRow icon={<IconLink size={20} />} href={place.sourceUrl}>
            <p dir="ltr" className="truncate text-end text-[17px]">
              {linkHost(place.sourceUrl)}
            </p>
            <p className="text-[13px] text-sub">باز کردن لینک</p>
          </InfoRow>
        </div>
      ) : null}

      <div className="pt-4">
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
      </div>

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
