"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { searchPlacesAction } from "@/app/actions/search";
import { IconEdit, IconLink, IconPin, IconSearch } from "@/components/icons";
import { Card, ErrorText, cx, inputClass } from "@/components/ui";
import { useLocation } from "@/components/use-location";
import type { LatLng } from "@/lib/core/geo";
import type { PlaceResult } from "@/lib/core/search";
import { withQuery } from "@/lib/filter-params";
import { formatKm } from "@/lib/format";

function formHref(listId: string, r: PlaceResult) {
  return withQuery(`/l/${listId}/add/form`, {
    name: r.name,
    address: r.address ?? undefined,
    city: r.city ?? undefined,
    lat: r.lat.toFixed(6),
    lng: r.lng.toFixed(6),
    kind: r.suggestedKind ?? undefined,
  });
}

const DEBOUNCE_MS = 350;

export function AddHub({ listId }: { listId: string }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { location } = useLocation();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Searches shortly after the person stops typing; a newer search replaces an older one. */
  function onQueryChange(value: string, near: LatLng | null) {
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
        const res = await searchPlacesAction(q, near ?? undefined);
        if (id !== latest.current) return;
        if (res.ok) setResults(res.data);
        else {
          setResults(null);
          setError(res.error);
        }
      } catch {
        if (id === latest.current) setError("اتصال برقرار نشد. اینترنتت رو چک کن");
      } finally {
        if (id === latest.current) setSearching(false);
      }
    }, DEBOUNCE_MS);
  }

  const options = [
    { href: `/l/${listId}/add/link`, title: "لینک نقشه رو بچسبون", hint: "از نشان، بلد، گوگل مپ یا OpenStreetMap", icon: <IconLink />, tone: "bg-butter" },
    { href: `/l/${listId}/add/pin`, title: "روی نقشه پین بزن", hint: "مکان دقیق رو خودت انتخاب کن", icon: <IconPin />, tone: "bg-peach" },
    { href: `/l/${listId}/add/form`, title: "دستی اضافه کن", hint: "فقط اسم و شهر رو بنویس", icon: <IconEdit />, tone: "bg-chip" },
  ];

  const typed = query.trim();
  const hasResults = results !== null && results.length > 0;
  const noResults = results !== null && results.length === 0 && !searching;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <IconSearch size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-sub" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value, location)}
          placeholder="اسم جا رو بنویس، مثلاً چیز فکتوری"
          aria-label="جستجوی جا"
          enterKeyHint="search"
          autoFocus
          className={cx(inputClass, "border-2 border-accent ps-11")}
        />
      </div>

      <ErrorText>{error}</ErrorText>

      {searching ? <p className="px-1 text-sm text-sub">در حال جستجو…</p> : null}

      {hasResults ? (
        <ul className="flex flex-col gap-2.5" aria-label="نتیجه‌های جستجو">
          {results.map((r, i) => (
            <li key={`${r.lat},${r.lng},${i}`}>
              <Link href={formHref(listId, r)}>
                <Card className="flex items-center gap-3 px-4 py-3.5 active:scale-[0.99]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-butter text-accent">
                    <IconPin size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold">{r.name}</span>
                    <span className="block truncate text-xs text-sub">{[r.address, r.city].filter(Boolean).join("، ")}</span>
                  </span>
                  {r.distanceKm != null ? <span className="shrink-0 text-xs text-sub">{formatKm(r.distanceKm)}</span> : null}
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {noResults ? (
        <div className="flex flex-col gap-1.5 px-1 pt-2 text-center">
          <h2 className="text-xl font-bold">چیزی پیدا نکردیم</h2>
          <p className="text-sm leading-6 text-sub">شاید این جا هنوز روی نقشه ثبت نشده. این راه‌ها رو امتحان کن:</p>
        </div>
      ) : null}

      {!hasResults ? (
        <ul className="flex flex-col gap-3">
          {options.map((o) => (
            <li key={o.href}>
              <Link href={typed.length >= 2 && o.href.endsWith("/form") ? withQuery(o.href, { name: typed }) : o.href}>
                <Card className="flex items-center gap-3.5 p-3.5 active:scale-[0.99]">
                  <span className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full text-chip-ink", o.tone)}>{o.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium">{o.title}</span>
                    <span className="block text-xs text-sub">{o.hint}</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-center text-xs text-sub">
          جایی که دنبالشی نیست؟{" "}
          <Link href={withQuery(`/l/${listId}/add/form`, { name: typed })} className="font-medium text-accent">
            دستی اضافه‌ش کن
          </Link>
        </p>
      )}
    </div>
  );
}
