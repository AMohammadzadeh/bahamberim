"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addTypeAction } from "@/app/actions/lists";
import { addPlaceAction, editPlaceAction } from "@/app/actions/places";
import { IconPin, IconPlus } from "./icons";
import { Sheet } from "./sheet";
import { useToast } from "./toast";
import { useAction } from "./use-action";
import { Button, Chip, ErrorText, Field, Spacer, chipClass, cx, inputClass } from "./ui";
import type { Priority } from "@/lib/core/place-filters";
import { PRIORITY_LABEL } from "@/lib/format";

export interface PlaceFormValues {
  name: string;
  city: string;
  address: string;
  typeId: string | null;
  priority: Priority;
  note: string;
  sourceUrl: string;
  lat: number | null;
  lng: number | null;
}

type Props = {
  listId: string;
  listName: string;
  types: { id: string; name: string }[];
  initial: PlaceFormValues;
  /** the place came from a search, a link or a pin: its location is set */
  chosenFrom?: boolean;
} & ({ mode: "add" } | { mode: "edit"; placeId: string });

/** The place form (Figma 5), for adding a place and for editing one. */
export function PlaceForm(props: Props) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState(props.initial);
  const [types, setTypes] = useState(props.types);
  const [newTypeOpen, setNewTypeOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const { pending, error, run } = useAction();
  const typeAction = useAction();

  const set = <K extends keyof PlaceFormValues>(key: K, value: PlaceFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const hasLocation = values.lat != null && values.lng != null;

  function input() {
    return {
      name: values.name,
      city: values.city,
      address: values.address,
      typeId: values.typeId,
      priority: values.priority,
      note: values.note,
      sourceUrl: values.sourceUrl,
      lat: values.lat,
      lng: values.lng,
    };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (props.mode === "add") {
      run(
        () => addPlaceAction(props.listId, input()),
        () => {
          toast("به لیست اضافه شد");
          router.replace(`/l/${props.listId}`);
          router.refresh();
        },
      );
    } else {
      const placeId = props.placeId;
      run(
        () => editPlaceAction(placeId, input()),
        () => {
          toast("تغییرها ذخیره شد");
          router.replace(`/p/${placeId}`);
          router.refresh();
        },
      );
    }
  }

  function createType(e: React.FormEvent) {
    e.preventDefault();
    typeAction.run(
      () => addTypeAction(props.listId, newTypeName),
      ({ typeId }) => {
        setTypes([...types, { id: typeId, name: newTypeName.trim() }]);
        set("typeId", typeId);
        setNewTypeName("");
        setNewTypeOpen(false);
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      {props.chosenFrom && hasLocation ? (
        <div className="flex items-center gap-3 rounded-[24px] bg-white p-3.5 shadow-card">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-butter text-accent">
            <IconPin size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold">{values.name || "جای بدون اسم"}</p>
            <p className="truncate text-xs text-sub">{[values.address, values.city].filter(Boolean).join("، ") || "موقعیت روی نقشه ثبت شد"}</p>
          </div>
          {props.mode === "add" ? (
            <Link href={`/l/${props.listId}/add`} className="shrink-0 text-sm font-medium text-accent">
              تغییر
            </Link>
          ) : null}
        </div>
      ) : null}

      <Field label="اسم جا" htmlFor="place-name">
        <input
          id="place-name"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={120}
          placeholder="مثلاً کافه رستوران چیز فکتوری"
          className={inputClass}
          autoFocus={props.mode === "add" && !values.name}
        />
      </Field>

      {!props.chosenFrom || !hasLocation ? (
        <Field label="شهر یا محله (اختیاری)" htmlFor="place-city">
          <input id="place-city" value={values.city} onChange={(e) => set("city", e.target.value)} maxLength={80} placeholder="مثلاً تجریش، تهران" className={inputClass} />
        </Field>
      ) : null}

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">نوع</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <Chip key={t.id} selected={values.typeId === t.id} onClick={() => set("typeId", values.typeId === t.id ? null : t.id)}>
              {t.name}
            </Chip>
          ))}
          <button type="button" onClick={() => setNewTypeOpen(true)} className={cx(chipClass(), "gap-1 border border-dashed border-accent bg-transparent text-accent")}>
            <IconPlus size={16} /> نوع جدید
          </button>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">اولویت</legend>
        <div className="flex gap-1 rounded-full bg-chip p-1.5" role="radiogroup" aria-label="اولویت">
          {(["low", "normal", "high"] as Priority[]).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={values.priority === p}
              onClick={() => set("priority", p)}
              className={cx(
                "flex-1 rounded-full py-2.5 text-[15px] font-medium transition-colors",
                values.priority === p ? "bg-accent text-white" : "text-chip-ink",
              )}
            >
              {PRIORITY_LABEL[p]}
            </button>
          ))}
        </div>
      </fieldset>

      <Field label="یادداشت (اختیاری)" htmlFor="place-note">
        <textarea
          id="place-note"
          value={values.note}
          onChange={(e) => set("note", e.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="مثلاً پاستاش تو ریل خیلی خوب بود، حتماً بریم!"
          className={cx(inputClass, "resize-none py-3.5 text-[15px]")}
        />
      </Field>

      <Field label="لینک اصلی (اختیاری)" htmlFor="place-link" hint="مثلاً لینک ریل یا پستی که این جا رو از توش پیدا کردی">
        <input
          id="place-link"
          dir="ltr"
          value={values.sourceUrl}
          onChange={(e) => set("sourceUrl", e.target.value)}
          placeholder="https://instagram.com/reel/…"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
        />
      </Field>

      <ErrorText>{error}</ErrorText>
      <Spacer />
      <Button type="submit" loading={pending} disabled={!values.name.trim()}>
        {props.mode === "add" ? `ذخیره در لیست ${props.listName}` : "ذخیره‌ی تغییرها"}
      </Button>

      <Sheet open={newTypeOpen} onClose={() => setNewTypeOpen(false)} title="نوع جدید">
        <form onSubmit={createType} className="flex flex-col gap-4">
          <input
            value={newTypeName}
            onChange={(e) => setNewTypeName(e.target.value)}
            maxLength={30}
            placeholder="مثلاً پارک"
            aria-label="اسم نوع"
            className={inputClass}
            autoFocus
          />
          <ErrorText>{typeAction.error}</ErrorText>
          <Button type="submit" loading={typeAction.pending} disabled={!newTypeName.trim()}>
            افزودن
          </Button>
        </form>
      </Sheet>
    </form>
  );
}
