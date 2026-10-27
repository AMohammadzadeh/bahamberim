import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronLeft, IconDice } from "@/components/icons";
import { ListTabs } from "@/components/list-tabs";
import { PlaceCardItem } from "@/components/place-card";
import { Avatar, Button, Chip, EmptyState, PageHeader, Screen } from "@/components/ui";
import { can, listMembers } from "@/lib/core/lists";
import { listPlaces } from "@/lib/core/places";
import { listTypesFor } from "@/lib/core/types";
import { parseFilters, withQuery } from "@/lib/filter-params";
import { fa, formatKm } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { FilterButton } from "./filter-sheet";
import { MapTab } from "./map-tab";

export const metadata: Metadata = { title: "لیست" };

export default async function ListHomePage({ params, searchParams }: PageProps<"/l/[listId]">) {
  const { listId } = await params;
  const sp = await searchParams;
  const { user, db, access } = await loadList(listId);
  const { filters, query } = parseFilters(sp);
  const tab = sp.tab === "map" ? "map" : "list";

  const [cards, everything, types, members] = await Promise.all([
    listPlaces(db, user.id, listId, filters),
    listPlaces(db, user.id, listId, { status: "all" }),
    listTypesFor(db, user.id, listId),
    listMembers(db, user.id, listId),
  ]);
  const doneCount = everything.filter((p) => p.status === "done").length;
  const hasFilters = Object.keys(query).length > 0;
  const base = `/l/${listId}`;
  const keep: Record<string, string> = tab === "map" ? { tab: "map" } : {};

  const stack = members.slice(0, 3);
  const header = (
    <PageHeader
      title={access.list.name}
      backHref="/lists"
      subtitle={
        <Link href={`${base}/visited`} className="inline-flex items-center gap-0.5">
          {fa(doneCount)} جای رفته <IconChevronLeft size={14} />
        </Link>
      }
      trailing={
        <Link href={`${base}/settings`} aria-label="تنظیمات لیست و اعضا" className="flex shrink-0 items-center">
          {stack.map((m, i) => (
            <Avatar
              key={m.userId}
              name={m.name}
              tone={i % 2 ? "ink" : "accent"}
              size={40}
              className={i > 0 ? "-ms-3 ring-2 ring-cream" : "ring-2 ring-cream"}
            />
          ))}
        </Link>
      }
    />
  );

  if (everything.length === 0) {
    return (
      <Screen>
        {header}
        <div className="flex flex-1 flex-col justify-center">
          <EmptyState
            icon={<span className="text-[56px] font-bold">؟</span>}
            title="هنوز جایی اضافه نکردید"
            text="هر جایی که یادتون اومد، همین‌جا بنویسید تا وقتی نمی‌دونید کجا برید، یادتون بیاد"
          />
        </div>
        {can(access, "add") ? <Button href={`${base}/add`}>اولین جا رو اضافه کن</Button> : null}
        <ListTabs listId={listId} active={tab} query={query} canAdd={false} />
      </Screen>
    );
  }

  const chips = (
    <div className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      <FilterButton
        listId={listId}
        places={everything.map((p) => ({ typeId: p.typeId, priority: p.priority, status: p.status, lat: p.lat, lng: p.lng }))}
        types={types.map((t) => ({ id: t.id, name: t.name }))}
        current={filters}
        keep={keep}
      />
      <Chip href={withQuery(base, { ...keep, ...query, type: undefined })} selected={!filters.typeId}>
        همه
      </Chip>
      {types.map((t) => (
        <Chip key={t.id} href={withQuery(base, { ...keep, ...query, type: t.id })} selected={filters.typeId === t.id}>
          {t.name}
        </Chip>
      ))}
    </div>
  );

  if (tab === "map") {
    const located = cards.filter((p) => p.lat != null && p.lng != null);
    return (
      <Screen>
        {header}
        {chips}
        <MapTab
          places={located.map((p) => ({
            id: p.id,
            name: p.name,
            lat: p.lat as number,
            lng: p.lng as number,
            priority: p.priority,
            typeName: p.typeName,
            address: p.address,
            city: p.city,
            status: p.status,
            distanceLabel: p.distanceKm != null ? formatKm(p.distanceKm) : null,
          }))}
          withoutLocation={cards.length - located.length}
        />
        <ListTabs listId={listId} active="map" query={query} canAdd={can(access, "add")} />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      {chips}
      {cards.length === 0 ? (
        <EmptyState
          icon={<IconDice size={52} />}
          title="جایی پیدا نشد"
          text={hasFilters ? "با این فیلترها جایی توی لیست نیست." : "همه‌ی جاها رو رفتید! یه جای جدید اضافه کنید."}
        >
          {hasFilters ? (
            <Link href={withQuery(base, keep)} replace className="text-sm font-medium text-accent">
              پاک کردن فیلترها
            </Link>
          ) : null}
        </EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {cards.map((p, i) => (
              <li key={p.id}>
                <PlaceCardItem place={p} index={i} />
              </li>
            ))}
          </ul>
          <Button href={withQuery(`${base}/pick`, query)}>یکی برامون انتخاب کن</Button>
        </>
      )}
      <ListTabs listId={listId} active="list" query={query} canAdd={can(access, "add")} />
    </Screen>
  );
}
