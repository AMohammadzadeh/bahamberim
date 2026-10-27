"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { resolveLinkAction } from "@/app/actions/search";
import { MiniMap } from "@/components/map";
import { Button, ErrorText, Field, Spacer, cx, inputClass } from "@/components/ui";
import type { LatLng } from "@/lib/core/geo";
import { withQuery } from "@/lib/filter-params";

const LOOKS_LIKE_LINK = /^(https?:\/\/|geo:)/i;

/** Paste a map link: only the location is read from it; the name is typed by the person. */
export function LinkAdder({ listId }: { listId: string }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [point, setPoint] = useState<LatLng | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Reads the link shortly after the person stops typing or pastes; a newer link replaces an older one. */
  function onLinkChange(raw: string) {
    setLink(raw);
    clearTimeout(timer.current);
    const value = raw.trim();
    const id = ++latest.current;
    setPoint(null);
    setError(null);
    setBusy(false);
    if (!value) return;
    if (!LOOKS_LIKE_LINK.test(value)) {
      setError("این یه لینک درست نیست");
      return;
    }
    setBusy(true);
    timer.current = setTimeout(async () => {
      try {
        const res = await resolveLinkAction(value);
        if (id !== latest.current) return;
        if (res.ok) setPoint(res.data);
        else setError(res.error);
      } catch {
        if (id === latest.current) setError("اتصال برقرار نشد. اینترنتت رو چک کن");
      } finally {
        if (id === latest.current) setBusy(false);
      }
    }, 500);
  }

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (!point) return;
    router.push(withQuery(`/l/${listId}/add/form`, { name: name.trim(), lat: point.lat.toFixed(6), lng: point.lng.toFixed(6) }));
  }

  return (
    <form onSubmit={next} className="flex flex-1 flex-col gap-4">
      <Field label="لینک" htmlFor="map-link" hint="لینک اشتراک‌گذاری از نشان، بلد، گوگل مپ یا OpenStreetMap رو بچسبون.">
        <input
          id="map-link"
          dir="ltr"
          value={link}
          onChange={(e) => onLinkChange(e.target.value)}
          placeholder="https://…"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cx(inputClass, point && "border-2 border-ok")}
          autoFocus
        />
      </Field>

      {busy ? <p className="text-sm text-sub">در حال خوندن لینک…</p> : null}
      <ErrorText>{error}</ErrorText>

      {point ? (
        <>
          <p className="flex items-center gap-1.5 text-sm font-medium text-ok" role="status">
            ✓ مکان از لینک خونده شد
          </p>
          <div className="h-36 overflow-hidden rounded-[24px] shadow-card">
            <MiniMap lat={point.lat} lng={point.lng} />
          </div>
          <Field label="اسم جا" htmlFor="map-name" hint="از لینک فقط موقعیت خونده می‌شه؛ اسم رو خودت می‌نویسی.">
            <input id="map-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="مثلاً باروکال" className={inputClass} />
          </Field>
        </>
      ) : null}

      <Spacer />
      <Button type="submit" disabled={!point || !name.trim()}>
        ادامه
      </Button>
    </form>
  );
}
