import { readEdition } from "@/lib/design-trial";
import styles from "@/components/trial/trial.module.css";
import { TrialList } from "./trial-list";
import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronRight, IconSettings, IconShare } from "@/components/icons";
import { ListTabs } from "@/components/list-tabs";
import { PlaceRow } from "@/components/place-card";
import { CountSeat, EmptySeat, Seat } from "@/components/seat";
import { Button, Chip, EmptyState, Screen } from "@/components/ui";
import { RowWants, type WantsBoot, WantsProvider } from "@/components/wants";
import { can, listHeadingsForUser } from "@/lib/core/lists";
import { originsFor } from "@/lib/core/transfer";
import { listPlaces } from "@/lib/core/places";
import { listTypesFor } from "@/lib/core/types";
import { parseFilters, withQuery } from "@/lib/filter-params";
import { fa } from "@/lib/format";
import { listNameProps, loadList } from "@/lib/list-page";
import { initialOf, stripLabel } from "@/lib/people";
import { typeScale } from "@/lib/type-colors";
import { type WantsView, loadWantsView } from "@/lib/wants-view";
import { ListNames } from "./list-names";
import { FilterButton } from "./filter-sheet";
import { type AccentPins, MapStrip, MapTab } from "./map-tab";

export const metadata: Metadata = { title: "لیست" };

/** The members strip (#240): 40 px seats, creator first; up to four seats, then three and «+N»; one member: a dashed invite seat. */
function MembersStrip({ view, inviteHref }: { view: WantsView; inviteHref: string | null }) {
  const m = view.strip;
  const shown = m.length <= 4 ? m : m.slice(0, 3);
  const other = m.find((p) => !p.isMe) ?? null;
  return (
    <div className="flex items-center gap-2.5 pt-2.5 pb-1.5">
      <span className="flex items-center">
        {shown.map((p, i) => (
          <Seat key={p.userId} size={40} scale={p.scale} initial={initialOf(p.name)} className={i > 0 ? "-ms-2.5" : undefined} />
        ))}
        {m.length > 4 ? (
          <span className="-ms-2.5">
            <CountSeat size={40} count={m.length - 3} />
          </span>
        ) : null}
        {m.length === 1 && inviteHref ? (
          <Link href={inviteHref} aria-label="دعوت به لیست" className="-my-0.5 -ms-2 grid h-11 w-11 place-items-center">
            <EmptySeat size={40} initial={null} className="bg-page" />
          </Link>
        ) : null}
      </span>
      <span className="text-[15px] text-sub">{stripLabel(m.length, other?.name ?? null)}</span>
    </div>
  );
}

/** The list screen (DESIGN.md "List screen"): header with members, type chips, map strip, flat rows, tab bar (list · pick one · add). */
export default async function ListHomePage({ params, searchParams }: PageProps<"/l/[listId]">) {
  const { listId } = await params;
  const sp = await searchParams;
  const { user, db, access } = await loadList(listId);
  const { filters, query } = parseFilters(sp);
  const enlarged = sp.tab === "map";

  const [edition, cards, everything, types, view, headings] = await Promise.all([
    readEdition(db, user.id),
    listPlaces(db, user.id, listId, filters),
    listPlaces(db, user.id, listId, { status: "all" }),
    listTypesFor(db, user.id, listId),
    loadWantsView(db, user.id, listId),
    enlarged ? [] : listHeadingsForUser(db, user.id),
  ]);
  const origins = await originsFor(db, user.id, listId);
  const doneCount = everything.filter((p) => p.status === "done").length;
  const todoCount = everything.length - doneCount;
  const hasFilters = Object.keys(query).length > 0;
  const base = `/l/${listId}`;
  const canAdd = can(access, "add");
  const scales = Object.fromEntries(cards.map((p) => [p.id, typeScale(types, p.typeId)]));

  const agreed = view.memberCount >= 2 ? (view.memberCount === 2 ? "هر دو گفتید بریم" : "همه گفتید بریم") : "حتماً بریم";
  const accent: AccentPins = Object.fromEntries(cards.filter((p) => view.accent(p.want)).map((p) => [p.id, agreed]));

  if (enlarged) return <MapTab trial={edition === "v1"} places={cards} scales={scales} accent={accent} closeHref={withQuery(base, query)} />;

  if (edition === "v1") {
    return (
      <Screen className={`${styles.paper} gap-0 pb-0`}>
        <TrialList
          listId={listId} view={view} cards={cards} everything={everything} types={types}
          query={query} filters={filters} canAdd={canAdd} canInvite={can(access, "invite")} origins={origins}
          names={<ListNames surface="title" toastLift={80} {...listNameProps({ access, userId: user.id, members: view.strip, headings })} />}
        />
      </Screen>
    );
  }

  // Seats only once wants are on (#240 cutover), and only on places still to do.
  const seats = Object.fromEntries(
    cards.flatMap((p) => {
      const current = view.current(p.id, p.status, p.want);
      return current ? [[p.id, current] as const] : [];
    }),
  );
  const noWantYet = everything.every((p) => p.status !== "todo" || view.myLevel(p.want) === "none");
  const boot: WantsBoot = {
    listId,
    memberCount: view.memberCount,
    me: { name: view.me.name, scale: view.me.scale },
    places: seats,
    cueOrder: view.active && view.memberCount >= 2 && noWantYet ? cards.filter((p) => seats[p.id]).map((p) => p.id) : [],
    lift: 64,
  };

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
      <ListNames
        surface="title"
        toastLift={boot.lift}
        {...listNameProps({ access, userId: user.id, members: view.strip, headings })}
      />
      <MembersStrip view={view} inviteHref={can(access, "invite") ? `${base}/invite?from=seat` : null} />
      {everything.length > 0 ? (
        <p className="text-[13px] text-sub">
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
            {canAdd ? <Button href={`${base}/add?entry=empty_state`}>اولین جا رو اضافه کن</Button> : null}
          </EmptyState>
        </div>
        <ListTabs listId={listId} canAdd={canAdd} pickHref={null} />
      </Screen>
    );
  }

  const selectedType = types.find((t) => t.id === filters.typeId);
  const pickHref = cards.length > 0 ? withQuery(`${base}/pick`, query) : null;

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
          places={everything.map((p) => ({ typeId: p.typeId, status: p.status, lat: p.lat, lng: p.lng }))}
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
            <MapStrip places={cards} accent={accent} enlargeHref={withQuery(base, { ...query, tab: "map" })} />
            {cards.some((p) => p.lat == null) ? (
              <p className="pt-2 text-[13px] text-sub">
                {cards.filter((p) => p.lat == null).length === 1
                  ? "یک جا موقعیت نداره و روی نقشه نیست"
                  : `${fa(cards.filter((p) => p.lat == null).length)} جا موقعیت ندارن و روی نقشه نیستن`}
              </p>
            ) : null}
          </div>
          <WantsProvider boot={boot}>
            <ul className="-mx-4">
              {cards.map((p) => (
                <li key={p.id}>
                  <PlaceRow
                    imported={origins?.has(p.id)}
                    cover={origins?.get(p.id)?.cover}
                    place={p}
                    scale={scales[p.id]}
                    wants={
                      seats[p.id] ? (
                        <RowWants
                          placeId={p.id}
                          placeName={p.name}
                          others={view.others(p.want, p.createdBy)}
                          soloSeat={view.myLevel(p.want) === "strong"}
                        />
                      ) : null
                    }
                  />
                </li>
              ))}
            </ul>
          </WantsProvider>
        </>
      )}
      <ListTabs listId={listId} canAdd={canAdd} pickHref={pickHref} />
    </Screen>
  );
}
