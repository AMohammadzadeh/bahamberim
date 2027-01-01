"use client";

import { rankedChoices } from "@/lib/inbox-ranking";
import { Fragment, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resolveAction } from "@/app/actions/inbox";
import { searchPlacesAction } from "@/app/actions/search";
import { AppTabs } from "@/components/app-tabs";
import { IconCheck, IconChevronLeft, IconInbox, IconInstagram, IconLock, IconTrash } from "@/components/icons";
import { InstagramMark, PlaceThumb } from "@/components/place-card";
import { Sheet } from "@/components/sheet";
import { Transfer, type Targets } from "@/components/transfer";
import { Button, EmptyState, ErrorText, cx, inputClass, settingsRow } from "@/components/ui";
import type { PlaceResult } from "@/lib/core/search";
import type { InboxVenue } from "@/lib/db/schema";
import { maxSelection } from "@/lib/inbox-contract";
import { fa } from "@/lib/format";

type Item = { cover: string | null; id: string; venue: InboxVenue | null; query: string; day: string; url: string | null };
const kinds = {
  cafe: { label: "کافه", icon: "cup", scale: "amber" },
  restaurant: { label: "رستوران", icon: "fork", scale: "orange" },
  sight: { label: "دیدنی", icon: "camera", scale: "teal" },
} as const;

function title(item: Item) {
  return item.venue?.name || item.query || (item.url?.includes("/reel/") ? "ریلز اینستاگرام" : "پست اینستاگرام");
}

export function Inbox({ trial, items, linked, targets, available, pending }: { trial: boolean; available: boolean; pending: boolean; items: Item[]; linked: boolean; targets: Targets }) {
  const [selected, setSelected] = useState<string[] | null>(null);
  const [current, setCurrent] = useState<Item | null>(null);
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener("visibilitychange", refresh);
    const timer = pending ? setInterval(refresh, 2000) : undefined;
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, pending]);

  const reset = () => {
    setCurrent(null);
    setSelected(null);
  };
  return <>
    <header className="flex min-h-16 items-center justify-between">
      <h1 className="flex items-center gap-2 text-[28px] font-semibold">
        {selected?.length ? fa(selected.length) + " جا" : <>ورودی<IconLock className="text-sub" size={17} /></>}
      </h1>
      {items.some((item) => item.venue) &&
        <button className="min-h-11 px-1 text-[15px] text-accent" onClick={() => setSelected(selected ? null : [])}>
          {selected ? "لغو" : "انتخاب"}
        </button>}
    </header>
    {!items.length && <div className="my-auto flex flex-col items-center gap-4">
      <IconInbox size={50} className="text-sub" />
      <EmptyState title="ورودی خالیه">
        {available && (linked ? <a dir="ltr" href="https://ig.me/m/bahamberim.app" rel="noreferrer" target="_blank" className="text-accent">@bahamberim.app</a>
          : <Button href="/profile">اتصال به اینستاگرام</Button>)}
      </EmptyState>
    </div>}
    <div className="mb-5">
      {items.map((item, index) => {
        const { venue, id, day } = item;
        const kind = venue?.kind && kinds[venue.kind];
        const checked = selected?.includes(id) ?? false;
        return <Fragment key={id}>
          {items[index - 1]?.day !== day && <h2 className="pb-1 pt-3 text-[13px] text-sub">{day}</h2>}
          <button className={cx("flex h-[76px] w-full items-center gap-3 text-start active:bg-fill", checked && "bg-fill")}
            aria-pressed={selected && venue ? checked : undefined}
            disabled={!!selected && (!venue || (!checked && selected.length >= maxSelection))}
            onClick={() => selected ? setSelected(checked ? selected.filter((key) => key !== id) : [...selected, id]) : setCurrent(item)}>
            <InstagramMark><PlaceThumb cover={item.cover} icon={kind?.icon ?? null} scale={kind?.scale ?? null} /></InstagramMark>
            <span className="flex h-full min-w-0 flex-1 items-center gap-2 border-b-[0.67px] border-line">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-[17px] font-semibold">{title(item)}</span>
                {venue ? <span className="truncate text-[15px] text-sub">
                  {[kind?.label, venue.address || venue.city].filter(Boolean).join(" · ")}
                </span> : <span className="text-[15px] text-sub">پیدا کردن جا</span>}
              </span>
              {selected ? venue && <span className={cx("grid size-6 place-items-center rounded-full border",
                checked ? "border-accent bg-accent text-page" : "border-line")}>{checked && <IconCheck size={16} />}</span>
                : venue ? <span className="px-1 text-xl text-sub" aria-hidden>•••</span> : <IconChevronLeft className="text-sub" />}
            </span>
          </button>
        </Fragment>;
      })}
    </div>
    {selected ? <div className="sticky bottom-0 mt-auto border-t border-line bg-page pb-[env(safe-area-inset-bottom)]">
      <Transfer ids={selected} sharesPost={items.some((item) => item.url && selected.includes(item.id))} targets={targets} onComplete={reset} />
    </div> : <AppTabs trial={trial} active="inbox" inbox />}
    {current && <ItemSheet item={current} targets={targets} close={reset} />}
  </>;
}

function ItemSheet({ item, targets, close }: { item: Item; targets: Targets; close: () => void }) {
  const [editing, setEditing] = useState(!item.venue);
  const [removing, setRemoving] = useState(false);
  const [query, setQuery] = useState(item.venue?.name || item.query);
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  function save(venue: InboxVenue | null) {
    start(async () => {
      const result = await resolveAction(item.id, venue);
      if (!result.ok) return setError(result.error);
      close();
      router.refresh();
    });
  }
  return <Sheet title={title(item)} open onClose={close}>
    {item.url && <a className="flex items-center gap-2 text-accent" href={item.url} target="_blank" rel="noreferrer">
      <IconInstagram size={20} />دیدن در اینستاگرام</a>}
    {removing ? <>
      <p>با حذف از ورودی، دیگه نمی‌تونی این مورد رو برگردونی.</p>
      <Button variant="danger" loading={busy} onClick={() => save(null)}><IconTrash />حذف از ورودی</Button>
    </> :
      editing ? <>
        <form className="flex flex-col gap-2" onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const found = await searchPlacesAction(query.trim());
            if (!found.ok) return setError("جست‌وجو الان در دسترس نیست.");
            setResults(rankedChoices(query, found.data));
          });
        }}>
          <label htmlFor="venue-name" className="text-sm text-sub">نام جا</label>
          <input id="venue-name" className={inputClass} maxLength={120} value={query} disabled={busy}
            onChange={(e) => { setQuery(e.target.value); setResults(null); setError(""); }} />
          <Button type="submit" disabled={!query.trim()} loading={busy}>جست‌وجو روی نقشه</Button>
        </form>
        {results?.length === 0 && <p className="text-sub">جایی با این اسم پیدا نکردیم.</p>}
        {results?.map(({name, city, address, lat, lng, suggestedKind}, index) =>
          <button key={index} className={settingsRow} disabled={busy} onClick={() => save({name, city, address, lat, lng, kind: suggestedKind})}>
            <span>{name}<span className="block text-sm text-sub">{[city,address].filter(Boolean).join("، ")}</span></span>
            <IconChevronLeft size={18} />
          </button>)}
        {query.trim() && <button className="min-h-11 text-accent" disabled={busy} onClick={() => save({
          name: query.trim(), city: null, address: null, lat: null, lng: null, kind: null,
        })}>ذخیره بدون موقعیت</button>}
      </> : <>
        <p className="text-sub">{[item.venue?.address, item.venue?.city].filter(Boolean).join("، ")}</p>
        <Transfer targets={targets} sharesPost={!!item.url} ids={[item.id]} onComplete={close} />
        <button className={settingsRow} onClick={() => setEditing(true)}>تغییر جا</button>
      </>}
    {error && <ErrorText>{error}</ErrorText>}
    <button className="min-h-11 text-sub" disabled={busy} onClick={() => removing ? setRemoving(false) : setRemoving(true)}>
      {removing ? "انصراف" : "حذف"}
    </button>
  </Sheet>;
}
