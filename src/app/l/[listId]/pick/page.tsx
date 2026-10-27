import type { Metadata } from "next";
import { IconDice } from "@/components/icons";
import { PlaceThumb } from "@/components/place-card";
import { Button, EmptyState, PageHeader, Screen, Spacer, Tag, TextLink } from "@/components/ui";
import { pickForList } from "@/lib/core/pick";
import { parseFilters, withQuery } from "@/lib/filter-params";
import { PRIORITY_LABEL, fa, formatKm } from "@/lib/format";
import { loadList } from "@/lib/list-page";

export const metadata: Metadata = { title: "یکی برامون انتخاب کن" };

export default async function PickPage({ params, searchParams }: PageProps<"/l/[listId]/pick">) {
  const { listId } = await params;
  const sp = await searchParams;
  const { user, db } = await loadList(listId);
  const { filters, query } = parseFilters(sp);
  // this page only picks places still to do; a "done" filter would only confuse
  const { status: _ignored, ...pickFilters } = filters;
  void _ignored;
  const exclude = typeof sp.ex === "string" ? sp.ex : undefined;
  const { place, candidates } = await pickForList(db, user.id, listId, pickFilters, { excludeId: exclude });
  const back = withQuery(`/l/${listId}`, query);

  if (!place) {
    return (
      <Screen>
        <PageHeader title="یکی برامون انتخاب کن" backHref={back} />
        <Spacer />
        <EmptyState icon={<IconDice size={52} />} title="جایی برای انتخاب نیست" text="با این فیلترها جایی که هنوز نرفته باشید پیدا نشد. فیلترها رو عوض کن یا یه جای جدید اضافه کن." />
        <Spacer />
        <Button href={back}>برگشت به لیست</Button>
      </Screen>
    );
  }

  const meta = [place.typeName, place.distanceKm != null ? formatKm(place.distanceKm) : place.city].filter(Boolean).join(" · ");
  return (
    <Screen>
      <PageHeader title="یکی برامون انتخاب کن" backHref={back} />
      <p className="text-[13px] text-sub">از بین {fa(candidates)} جای فیلترشده</p>

      <div className="flex flex-col items-center gap-3 rounded-[32px] bg-white px-5 py-6 text-center shadow-card">
        <PlaceThumb icon={place.typeIcon} size={120} />
        <h2 className="text-[22px] font-bold leading-snug">{place.name}</h2>
        {meta || place.address ? <p className="text-[13px] text-sub">{[place.address, meta].filter(Boolean).join(" · ")}</p> : null}
        <div className="flex flex-wrap justify-center gap-2">
          {place.typeName ? <Tag>{place.typeName}</Tag> : null}
          <Tag tone={place.priority === "high" ? "accent" : "chip"}>{place.priority === "high" ? "اولویت بالا" : PRIORITY_LABEL[place.priority]}</Tag>
          <Tag tone="butter">هنوز نرفتیم</Tag>
        </div>
        {place.note ? <p className="w-full rounded-[18px] bg-cream px-3.5 py-3 text-sm leading-6 text-chip-ink">«{place.note}»</p> : null}
      </div>

      <Spacer />
      <Button href={`/p/${place.id}`}>بریم!</Button>
      {candidates > 1 ? (
        <Button href={withQuery(`/l/${listId}/pick`, { ...query, ex: place.id })} variant="secondary" replace>
          یکی دیگه
        </Button>
      ) : null}
      <TextLink href={back}>تغییر فیلتر</TextLink>
    </Screen>
  );
}
