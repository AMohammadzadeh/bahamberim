"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconFilter, IconLocate } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { Button, Chip, SectionTitle, cx } from "@/components/ui";
import { useLocation } from "@/components/use-location";
import { type PlaceFilters, type PlaceStatus, type Priority, applyFilters } from "@/lib/core/place-filters";
import { fa, PRIORITY_LABEL } from "@/lib/format";
import { withQuery } from "@/lib/filter-params";

export interface LitePlace {
  typeId: string | null;
  priority: Priority;
  status: PlaceStatus;
  lat: number | null;
  lng: number | null;
}

interface Props {
  listId: string;
  places: LitePlace[];
  types: { id: string; name: string }[];
  current: PlaceFilters;
  /** other address values (like the map tab) that must survive a filter change */
  keep: Record<string, string>;
}

const STATUS_OPTIONS: { value: PlaceStatus | "all"; label: string }[] = [
  { value: "todo", label: "نرفته‌ها" },
  { value: "done", label: "رفته‌ها" },
  { value: "all", label: "همه" },
];

export function FilterButton(props: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PlaceFilters>(props.current);
  const { request, status: locStatus } = useLocation();

  const activeCount = [props.current.typeId, props.current.priority, props.current.status && props.current.status !== "todo", props.current.maxKm].filter(Boolean).length;
  const matching = applyFilters(props.places, draft).length;
  const anyLocated = props.places.some((p) => p.lat != null);

  function show() {
    setDraft(props.current);
    setOpen(true);
  }

  function apply(next: PlaceFilters) {
    const query: Record<string, string | undefined> = { ...props.keep };
    if (next.typeId) query.type = next.typeId;
    if (next.priority) query.priority = next.priority;
    if (next.status && next.status !== "todo") query.status = next.status;
    if (next.near && next.maxKm) {
      query.near = `${next.near.lat.toFixed(5)},${next.near.lng.toFixed(5)}`;
      query.km = String(next.maxKm);
    }
    router.replace(withQuery(`/l/${props.listId}`, query));
    setOpen(false);
  }

  async function enableDistance() {
    const point = draft.near ?? (await request());
    if (point) setDraft({ ...draft, near: point, maxKm: draft.maxKm ?? 10 });
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="فیلترها"
        className={cx(
          "relative grid h-10 w-10 shrink-0 place-items-center rounded-full",
          activeCount ? "bg-accent text-on-accent" : "bg-fill text-ink",
        )}
      >
        <IconFilter size={20} />
        {activeCount ? (
          <span className="absolute -top-1 -start-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-page">{fa(activeCount)}</span>
        ) : null}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <Button type="button" onClick={() => apply(draft)}>
            نمایش {fa(matching)} جا
          </Button>
        }
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-semibold">فیلترها</h2>
          <button type="button" onClick={() => apply({})} className="text-sm font-semibold text-accent">
            پاک کردن
          </button>
        </div>

        <section className="flex flex-col gap-2">
          <SectionTitle>دسته‌بندی</SectionTitle>
          <div className="flex flex-wrap gap-2">
            <Chip selected={!draft.typeId} onClick={() => setDraft({ ...draft, typeId: undefined })}>همه</Chip>
            {props.types.map((t) => (
              <Chip key={t.id} selected={draft.typeId === t.id} onClick={() => setDraft({ ...draft, typeId: t.id })}>
                {t.name}
              </Chip>
            ))}
            <Chip selected={draft.typeId === "none"} onClick={() => setDraft({ ...draft, typeId: "none" })}>بدون دسته‌بندی</Chip>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <SectionTitle>اولویت</SectionTitle>
          <div className="flex flex-wrap gap-2">
            <Chip selected={!draft.priority} onClick={() => setDraft({ ...draft, priority: undefined })}>همه</Chip>
            {(["high", "normal", "low"] as Priority[]).map((p) => (
              <Chip key={p} selected={draft.priority === p} onClick={() => setDraft({ ...draft, priority: p })}>
                {PRIORITY_LABEL[p]}
              </Chip>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <SectionTitle>وضعیت</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((o) => (
              <Chip key={o.value} selected={(draft.status ?? "todo") === o.value} onClick={() => setDraft({ ...draft, status: o.value })}>
                {o.label}
              </Chip>
            ))}
          </div>
        </section>

        {anyLocated ? (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <SectionTitle>فاصله</SectionTitle>
              {draft.maxKm ? <span className="text-sm font-semibold text-accent">تا {fa(draft.maxKm)} کیلومتر</span> : null}
            </div>
            {draft.near && draft.maxKm ? (
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={50}
                  step={1}
                  value={draft.maxKm}
                  onChange={(e) => setDraft({ ...draft, maxKm: Number(e.target.value) })}
                  aria-label="حداکثر فاصله به کیلومتر"
                  className="h-2 flex-1 accent-accent"
                  dir="ltr"
                />
                <button type="button" onClick={() => setDraft({ ...draft, near: undefined, maxKm: undefined })} className="text-sm text-sub">
                  حذف
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={enableDistance}
                className="flex items-center justify-center gap-2 rounded-[10px] bg-fill px-4 py-3 text-sm font-semibold text-ink"
              >
                <IconLocate size={18} />
                {locStatus === "asking" ? "در حال پیدا کردن موقعیت…" : "نزدیک‌ترین‌ها به من"}
              </button>
            )}
            {locStatus === "denied" ? <p className="text-[13px] text-sub">اجازهٔ دسترسی به موقعیتت داده نشد. از تنظیمات مرورگر فعالش کن.</p> : null}
            {locStatus === "unavailable" ? <p className="text-xs text-danger">موقعیتت پیدا نشد.</p> : null}
          </section>
        ) : null}
      </Sheet>
    </>
  );
}
