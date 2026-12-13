"use client";

import { instagramInteraction } from "@/lib/instagram-signal";
import { useAddTracking } from "@/components/add-tracking";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { searchPlacesAction, type SearchResult } from "@/app/actions/search";
import { IconEdit, IconLink, IconPin, IconSearch } from "@/components/icons";
import { ErrorText, cx, inputClass } from "@/components/ui";
import { useLocation } from "@/components/use-location";
import type { LatLng } from "@/lib/core/geo";
import type { PlaceResult } from "@/lib/core/search";
import { withQuery } from "@/lib/filter-params";
import { InstagramImport } from "./instagram-import";
import { formCoordinate, formatKm } from "@/lib/format";

function formHref(listId: string, r: PlaceResult) {
  return withQuery(`/l/${listId}/add/form`, {
    method: "search",
    name: r.name,
    address: r.address ?? undefined,
    city: r.city ?? undefined,
    lat: formCoordinate(r.lat),
    lng: formCoordinate(r.lng),
    kind: r.suggestedKind ?? undefined,
  });
}

const DEBOUNCE_MS = 350;

export function AddHub({ listId, instagram }: { listId: string; instagram: boolean }) {
  const searchInput = useRef<HTMLInputElement>(null);
  const [fromInstagram, setFromInstagram] = useState<{ attempt?: string } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { location } = useLocation();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(0);

  useEffect(() => () => {
    latest.current++;
    clearTimeout(timer.current);
  }, []);

  /** Searches shortly after the person stops typing; a newer search replaces an older one. */
  function onQueryChange(value: string, near: LatLng | null, source = fromInstagram) {
    setQuery(value);
    clearTimeout(timer.current);
    const q = value.trim();
    const id = ++latest.current;
    setError(null);
    if (q.length < 2) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    timer.current = setTimeout(async () => {
      try {
        const context = source?.attempt ? { list: listId, attempt: source.attempt } : undefined;
        const res = await searchPlacesAction(q, near ?? undefined, context);
        if (id !== latest.current) return;
        if (context && res.receipt) {
          void instagramInteraction({ ...context, action: "map", receipt: res.receipt }).catch(() => {});
        }
        if (res.ok) setResults(res.data);
        else {
          setResults(null);
          setError(res.error);
        }
      } catch {
        if (id === latest.current) setError("جست‌وجو انجام نشد. دوباره امتحان کن، یا با لینک نقشه یا پین روی نقشه اضافه کن.");
      } finally {
        if (id === latest.current) setSearching(false);
      }
    }, DEBOUNCE_MS);
  }

  const options = [
    { href: `/l/${listId}/add/link`, title: "لینک نقشه رو بچسبون", hint: "از نشان، بلد یا گوگل‌مپ", icon: <IconLink /> },
    { href: `/l/${listId}/add/pin`, title: "روی نقشه پین بذار", hint: "موقعیت دقیق رو خودت انتخاب کن", icon: <IconPin /> },
    { href: `/l/${listId}/add/form`, title: "دستی اضافه کن", hint: "فقط اسم و شهر رو بنویس", icon: <IconEdit /> },
  ];

  const typed = query.trim();
  const hasResults = results !== null && results.length > 0;
  const noResults = results !== null && results.length === 0 && !searching;

  const tracking = useAddTracking();
  useEffect(() => { tracking?.search(noResults); }, [tracking, noResults]);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <IconSearch size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-sub" />
        <input
          ref={searchInput}
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value, location)}
          placeholder="جست‌وجو"
          aria-label="جست‌وجوی جا"
          enterKeyHint="search"
          autoFocus
          className={cx(inputClass, "ps-11")}
        />
      </div>

      <ErrorText>{error}</ErrorText>

      {searching ? <p className="px-1 text-[15px] text-sub">در حال جست‌وجو…</p> : null}

      {hasResults ? (
        <ul className="-mx-4" aria-label="نتیجه‌های جست‌وجو">
          {results.map((r, i) => (
            <li key={`${r.lat},${r.lng},${i}`}>
              <Link href={formHref(listId, r)} onNavigate={() => {
                tracking?.select(fromInstagram?.attempt && r.proof
                  ? { attempt: fromInstagram.attempt, proof: r.proof } : undefined);
              }} className="flex items-center gap-3 ps-4 active:bg-fill">
                <IconPin size={20} className="shrink-0 text-sub" />
                <span className="flex min-w-0 flex-1 items-center gap-3 border-b-[0.67px] border-line py-3 pe-4">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px]">{r.name}</span>
                    <span className="block truncate text-[13px] text-sub">{[r.address, r.city].filter(Boolean).join("، ")}</span>
                  </span>
                  {r.distanceKm != null ? <span className="shrink-0 text-sm text-sub">{formatKm(r.distanceKm)}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {noResults ? (
        <div className="flex flex-col gap-1.5 px-1 pt-2 text-center">
          <h2 className="text-[22px] font-semibold">جایی با این اسم پیدا نکردیم</h2>
          <p className="text-[15px] leading-6 text-sub">شاید این جا هنوز روی نقشه ثبت نشده. این راه‌ها رو امتحان کن:</p>
        </div>
      ) : null}

      {fromInstagram ? (
        <button type="button" className="min-h-11 text-[15px] text-accent" onClick={() => {
          if (fromInstagram.attempt) {
            void instagramInteraction({ list: listId, attempt: fromInstagram.attempt, action: "discard" }).catch(() => {});
          }
          setFromInstagram(null);
          onQueryChange("", location);
        }}>برگشت به روش‌های دیگه</button>
      ) : !hasResults ? (
        <ul className="-mx-4">
          {instagram && <InstagramImport listId={listId} onFallback={() => searchInput.current?.focus()} onSearch={(q, attempt) => {
            setFromInstagram({ attempt });
            onQueryChange(q, location, { attempt });
          }} />}
          {options.map((o) => (
            <li key={o.href}>
              <Link
                href={typed.length >= 2 && o.href.endsWith("/form") ? withQuery(o.href, { name: typed }) : o.href}
                className="flex items-center gap-3 ps-4 active:bg-fill"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fill text-ink">{o.icon}</span>
                <span className="min-w-0 flex-1 border-b-[0.67px] border-line py-3 pe-4">
                  <span className="block text-[17px]">{o.title}</span>
                  <span className="block text-[13px] text-sub">{o.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-center text-[13px] text-sub">
          جایی که دنبالشی نیست؟{" "}
          <Link href={withQuery(`/l/${listId}/add/form`, { name: typed })} className="text-accent">
            دستی اضافه‌ش کن
          </Link>
        </p>
      )}
    </div>
  );
}
