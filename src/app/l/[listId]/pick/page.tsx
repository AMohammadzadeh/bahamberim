import type { Metadata } from "next";
import { PlaceThumb } from "@/components/place-card";
import { Seat } from "@/components/seat";
import { Button, EmptyState, PageHeader, Screen, Spacer, TextLink } from "@/components/ui";
import { pickForList } from "@/lib/core/pick";
import { listTypesFor } from "@/lib/core/types";
import { parseFilters, withQuery } from "@/lib/filter-params";
import { fa, formatKm } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { initialOf, pickLine } from "@/lib/people";
import { loadWantsView } from "@/lib/wants-view";
import { withProductEvents } from "@/lib/product-event-request";
import { typeScale } from "@/lib/type-colors";

export const metadata: Metadata = { title: "یکی برامون انتخاب کن" };

/** Pick for us (DESIGN.md): the chosen place's name first; "بریم!", another one, change the filter. */
export default async function PickPage({ params, searchParams }: PageProps<"/l/[listId]/pick">) {
  const { listId } = await params;
  const sp = await searchParams;
  const { user, db } = await loadList(listId);
  const { filters, query } = parseFilters(sp);
  // this page only picks places still to do; a "done" filter would only confuse
  const { status: _ignored, ...pickFilters } = filters;
  void _ignored;
  const exclude = typeof sp.ex === "string" ? sp.ex : undefined;
  const [{ place, candidates }, types, view] = await Promise.all([
    withProductEvents(() => pickForList(db, user.id, listId, pickFilters, { excludeId: exclude })),
    listTypesFor(db, user.id, listId),
    loadWantsView(db, user.id, listId),
  ]);
  const back = withQuery(`/l/${listId}`, query);

  if (!place) {
    return (
      <Screen>
        <PageHeader title="یکی برامون انتخاب کن" backHref={back} />
        <Spacer />
        <EmptyState title="جایی برای انتخاب نیست" text="با این فیلترها جای نرفته‌ای توی لیست نیست. فیلتر رو عوض کن یا یه جای جدید اضافه کن." />
        <Spacer />
        <Button href={back}>برگشت به لیست</Button>
      </Screen>
    );
  }

  const filterName = types.find((t) => t.id === filters.typeId)?.name ?? "همه";
  // «سارا و رضا هم گفتن بریم» in place of the priority marker (#240); nothing before wants are on.
  const others = view.active ? view.others(place.want, place.createdBy) : [];
  const line = view.active ? pickLine({ memberCount: view.memberCount, mine: view.myLevel(place.want), others }) : "";
  const where = [place.address, place.distanceKm != null ? formatKm(place.distanceKm) : place.city].filter(Boolean).join(" · ");
  return (
    <Screen>
      <PageHeader title="یکی برامون انتخاب کن" backHref={back} />
      <p className="text-center text-[13px] text-sub">
        از بین {fa(candidates)} جا با فیلتر «{filterName}»
      </p>

      <Spacer />
      <div className="flex flex-col items-center gap-2.5 text-center">
        <PlaceThumb icon={place.typeIcon} scale={typeScale(types, place.typeId)} />
        <h2 className="text-[28px] font-semibold leading-snug">{place.name}</h2>
        {where ? <p className="text-[15px] text-sub">{where}</p> : null}
        <p className="text-[15px] text-sub">{[place.typeName, "هنوز نرفتیم"].filter(Boolean).join(" · ")}</p>
        {line ? (
          <p className="flex items-center gap-2 text-[15px] text-sub">
            {others.length > 0 ? (
              <span className="flex items-center">
                {others.slice(0, 2).map((o, i) => (
                  <Seat key={o.userId} size={24} scale={o.scale} initial={initialOf(o.name)} strong={o.level === "strong"} className={i > 0 ? "-ms-[7px]" : undefined} />
                ))}
              </span>
            ) : null}
            {line}
          </p>
        ) : null}
        {place.note ? <p className="mt-2 text-[15px] leading-7">«{place.note}»</p> : null}
      </div>
      <Spacer />

      <div className="flex flex-col gap-2.5">
        <Button href={`/p/${place.id}`}>بریم!</Button>
        {candidates > 1 ? (
          <Button href={withQuery(`/l/${listId}/pick`, { ...query, ex: place.id })} variant="secondary" replace>
            یکی دیگه
          </Button>
        ) : null}
        <TextLink href={back}>تغییر فیلتر</TextLink>
      </div>
    </Screen>
  );
}
