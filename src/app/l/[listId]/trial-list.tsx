import { RecheckTrial } from "@/components/trial/recheck";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconChevronRight, IconDice, IconPin, IconPlus, IconSettings, IconShare } from "@/components/icons";
import { InstagramMark, PlaceThumb } from "@/components/place-card";
import { Ribbon } from "@/components/trial/ribbon";
import { InterestCount } from "@/components/trial/interest";
import { Illustration } from "@/components/trial/art";
import styles from "@/components/trial/trial.module.css";
import type { PlaceCard } from "@/lib/core/places";
import type { originsFor } from "@/lib/core/transfer";
import { withQuery, type ParsedFilters } from "@/lib/filter-params";
import { fa, formatKm } from "@/lib/format";
import type { WantsView } from "@/lib/wants-view";
import { FilterButton } from "./filter-sheet";

type Props = ParsedFilters & {
  listId: string;
  names: ReactNode;
  canAdd: boolean;
  canInvite: boolean;
  types: { id: string; name: string }[];
  view: WantsView;
  cards: PlaceCard[];
  everything: PlaceCard[];
  origins: Awaited<ReturnType<typeof originsFor>>;
};

export function TrialList({ listId, names, canAdd, canInvite, types, view, cards, everything, query, filters, origins }: Props) {
  const base = `/l/${listId}`;
  const empty = !everything.length;
  const used = new Set(everything.map((place) => place.typeId));
  const filtered = Object.keys(query).length > 0;
  const invite = `${base}/invite?from=list`;
  const pick = <><IconDice size={23} />یکی انتخاب کن</>;
  return <>
    <RecheckTrial />
    <header className={styles.header}>
      <Link href="/lists" aria-label="لیست‌های من"><IconChevronRight /></Link>
      <div className={styles.identity}>
        <Ribbon id={listId} />
        <div className="min-w-0">
          {names}
          <Link href={base + "/settings"} className={styles.members}>{fa(view.memberCount)} نفر</Link>
        </div>
      </div>
      {canInvite && <Link href={invite} aria-label="دعوت به لیست"><IconShare /></Link>}
      <Link href={base + "/visited"} aria-label="تاریخچهٔ بازدیدها">
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2"/>
        </svg>
      </Link>
      <Link href={base + "/settings"} aria-label="تنظیمات لیست و اعضا"><IconSettings /></Link>
    </header>
    {!empty && <div className={styles.filters}>
      <nav aria-label="دسته‌بندی">
        {[{ id: undefined, name: "همه" }, ...types.filter((t) => used.has(t.id) || t.id === filters.typeId)].map((t) => (
          <Link replace key={t.id ?? "all"} href={withQuery(base, { ...query, type: t.id })}
            aria-current={filters.typeId === t.id ? "true" : undefined}>{t.name}</Link>
        ))}
      </nav>
      <FilterButton trial listId={listId} current={filters} keep={{}}
        places={everything.map(({ typeId, status, lat, lng }) => ({ typeId, status, lat, lng }))}
        types={types.map(({ id, name }) => ({ id, name }))} />
    </div>}
    {!cards.length ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <h2 className={styles.title}>{empty ? "هنوز جایی توی این لیست نیست" : filtered ? "با این فیلترها جایی پیدا نشد" : "همهٔ جاهای این لیست رو رفتید"}</h2>
        {empty && canInvite && <Link className={styles.action} href={invite}><IconShare />دعوت به لیست</Link>}
        {!empty && filtered && <Link replace className={styles.action} href={base}>پاک کردن فیلترها</Link>}
      </div>
    ) : <ul>
      {cards.map((place) => {
        const current = view.current(place.id, place.status, place.want);
        const origin = origins?.get(place.id);
        const art = <Illustration icon={place.typeIcon} />;
        const area = place.address && place.city && !place.address.includes(place.city)
          ? `${place.city}، ${place.address}`
          : place.address || place.city;
        const context = [place.typeName, area, place.status === "done" && "رفتیم"].filter(Boolean);
        return <li key={place.id} className={styles.placeRow}>
          {origin ? <InstagramMark>{origin.cover ? <PlaceThumb scale={null} icon={place.typeIcon} cover={origin.cover} size={44} /> : art}</InstagramMark> : art}
          <div className={styles.rowBody}>
            <div className="min-w-0 flex-1">
              <h2 className={styles.title}>
                <Link className={styles.stretch} href={withQuery(`/p/${place.id}`, query)}>{place.name}</Link>
              </h2>
              {context.length > 0 && <p className={styles.support}>{context.join(" · ")}</p>}
            </div>
            <div className="flex flex-col items-end">
              {place.distanceKm != null && <span className={styles.meta}>{formatKm(place.distanceKm)}</span>}
              {current && <InterestCount name={place.name} mine={current.level} others={view.others(place.want, place.createdBy)} total={view.memberCount} />}
            </div>
          </div>
        </li>;
      })}
    </ul>}
    <nav className={styles.bar} aria-label="لیست">
      <Link href={withQuery(base, { ...query, tab: "map" })}><IconPin size={23} />نقشه</Link>
      {canAdd && <Link href={base + "/add?entry=" + (empty ? "empty_state" : "tab")} aria-label="افزودن جا" className={styles.add}><IconPlus size={26} /></Link>}
      {cards.length ? <Link href={withQuery(base + "/pick", query)}>{pick}</Link> : <span aria-disabled="true">{pick}</span>}
    </nav>
  </>;
}
