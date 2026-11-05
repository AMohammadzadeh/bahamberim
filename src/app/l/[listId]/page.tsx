import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronRight, IconSettings, IconShare } from "@/components/icons";
import { ListTabs } from "@/components/list-tabs";
import { PlaceRow } from "@/components/place-card";
import { Button, Chip, EmptyState, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { listPlaces } from "@/lib/core/places";
import { listTypesFor } from "@/lib/core/types";
import { parseFilters, withQuery } from "@/lib/filter-params";
import { fa } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { typeScale } from "@/lib/type-colors";
import { FilterButton } from "./filter-sheet";
import { MapStrip, MapTab } from "./map-tab";

export const metadata: Metadata = { title: "لیست" };

/** The list screen (DESIGN.md "List screen"): header, type chips, map strip, flat rows, pick-one bar, tab bar. */
export default async function ListHomePage({ params, searchParams }: PageProps<"/l/[listId]">) {
  const { listId } = await params;
  const sp = await searchParams;
  const { user, db, access } = await loadList(listId);
  const { filters, query } = parseFilters(sp);
  const enlarged = sp.tab === "map";

  const [cards, everything, types] = await Promise.all([
    listPlaces(db, user.id, listId, filters),
    listPlaces(db, user.id, listId, { status: "all" }),
    listTypesFor(db, user.id, listId),
  ]);
  const doneCount = everything.filter((p) => p.status === "done").length;
  const todoCount = everything.length - doneCount;
  const hasFilters = Object.keys(query).length > 0;
  const base = `/l/${listId}`;
  const canAdd = can(access, "add");
  const scales = Object.fromEntries(cards.map((p) => [p.id, typeScale(types, p.typeId)]));

  if (enlarged) return <MapTab places={cards} scales={scales} closeHref={withQuery(base, query)} />;

  const header = (
    <header className="flex flex-col">
      <div className="-mx-2 flex h-11 items-center justify-between">
        <Link href="/lists" aria-label="لیست‌های من" className="grid h-11 w-11 place-items-center text-ink">
          <IconChevronRight size={26} />
        </Link>
        <div className="flex items-center">
          <Link href={`${base}/settings`} aria-label="تنظیمات لیست و اعضا" className="grid h-11 w-11 place-items-center text-sub">
            <IconSettings size={24} />
          </Link>
          {can(access, "invite") ? (
            <Link href={`${base}/invite?from=list`} aria-label="دعوت به لیست" className="grid h-11 w-11 place-items-center text-sub">
              <IconShare size={24} />
            </Link>
          ) : null}
        </div>
      </div>
      <h1 className="truncate text-[28px] font-semibold leading-snug">{access.list.name}</h1>
      {everything.length > 0 ? (
        <p className="text-[15px] text-sub">
          {fa(todoCount)} جای نرفته ·{" "}
          <Link href={`${base}/visited`} className="underline-offset-4 active:underline">
            {fa(doneCount)} جای رفته
          </Link>
        </p>
      ) : null}
    </header>
  );

  if (everything.length === 0) {
    return (
      <Screen className="pb-0">
        {header}
        <div className="flex flex-1 flex-col justify-center">
          <EmptyState title="هنوز جایی توی این لیست نیست" text="هر جایی که دوست داری بری رو اینجا اضافه کن تا وقت انتخاب جلوی چشمت باشه.">
            {canAdd ? <Button href={`${base}/add`}>اولین جا رو اضافه کن</Button> : null}
          </EmptyState>
        </div>
        <ListTabs listId={listId} canAdd={canAdd} />
      </Screen>
    );
  }

  const selectedType = types.find((t) => t.id === filters.typeId);
  const pick = (
    <Button href={withQuery(`${base}/pick`, query)} disabled={cards.length === 0} className="h-12">
      یکی برامون انتخاب کن
    </Button>
  );

  return (
    <Screen className="gap-0 pb-0">
      {header}
      <div className="-mx-4 mt-2.5 flex items-center gap-2 overflow-x-auto border-b-[0.67px] border-line px-4 py-2.5 [scrollbar-width:none]">
        <Chip href={withQuery(base, { ...query, type: undefined })} selected={!filters.typeId}>
          همه
        </Chip>
        {types.map((t) => (
          <Chip key={t.id} href={withQuery(base, { ...query, type: t.id })} selected={filters.typeId === t.id}>
            {t.name}
          </Chip>
        ))}
        <FilterButton
          listId={listId}
          places={everything.map((p) => ({ typeId: p.typeId, priority: p.priority, status: p.status, lat: p.lat, lng: p.lng }))}
          types={types.map((t) => ({ id: t.id, name: t.name }))}
          current={filters}
          keep={{}}
        />
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title={selectedType ? `با فیلتر «${selectedType.name}» جایی پیدا نشد` : "با این فیلترها جایی پیدا نشد"}
          text={hasFilters ? "جایی با این فیلترها توی این لیست نیست." : "همهٔ جاهای این لیست رو رفتید."}
        >
          {hasFilters ? (
            <Link href={base} replace className="text-[15px] text-accent">
              پاک کردن فیلترها
            </Link>
          ) : null}
        </EmptyState>
      ) : (
        <>
          <div className="py-2.5">
            <MapStrip places={cards} enlargeHref={withQuery(base, { ...query, tab: "map" })} />
            {cards.some((p) => p.lat == null) ? (
              <p className="pt-2 text-[13px] text-sub">
                {cards.filter((p) => p.lat == null).length === 1
                  ? "یک جا موقعیت نداره و روی نقشه نیست"
                  : `${fa(cards.filter((p) => p.lat == null).length)} جا موقعیت ندارن و روی نقشه نیستن`}
              </p>
            ) : null}
          </div>
          <ul className="-mx-4">
            {cards.map((p) => (
              <li key={p.id}>
                <PlaceRow place={p} scale={scales[p.id]} />
              </li>
            ))}
          </ul>
        </>
      )}
      <ListTabs listId={listId} canAdd={canAdd} above={pick} />
    </Screen>
  );
}
