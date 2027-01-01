"use client";

import styles from "./trial/trial.module.css";
import { useAddTracking } from "./add-tracking";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { addTypeAction } from "@/app/actions/lists";
import { addPlaceAction, editPlaceAction } from "@/app/actions/places";
import { draftOf, keepDraft, parseDraft, type PlaceFormValues, pinFromEdit, readDraft, resumeDraft } from "@/lib/place-draft";
import { IconPin, IconPlus } from "./icons";
import { NoSpotRow } from "./info-row";
import { Sheet } from "./sheet";
import { useToast } from "./toast";
import { useAction } from "./use-action";
import { Button, Chip, ErrorText, Field, Spacer, chipClass, cx, inputClass } from "./ui";
import type { PLACE_METHODS } from "@/lib/product-event";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

const browserSession = () => (typeof window === "undefined" ? undefined : window.sessionStorage);
// the draft is written only just before leaving this screen, so there is nothing to listen to
const noSubscription = () => () => {};

type Props = {
  trial?: boolean;
  listId: string;
  listName: string;
  types: { id: string; name: string }[];
  initial: PlaceFormValues;
  /** the place came from a search, a link or a pin: its location is set */
  chosenFrom?: boolean;
  method?: (typeof PLACE_METHODS)[number];
} & ({ mode: "add" } | { mode: "edit"; placeId: string; /** the signed-in person: their draft only */ userId: string });

/** The place form (Figma 5), for adding a place and for editing one. */
export function PlaceForm(props: Props) {
  const tracking = useAddTracking();
  const router = useRouter();
  const toast = useToast();
  const [original, setOriginal] = useState(props.initial);
  const [values, setValues] = useState(props.initial);
  const [types, setTypes] = useState(props.types);
  const [newTypeOpen, setNewTypeOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const { pending, error, run } = useAction();
  const typeAction = useAction();

  const editingId = props.mode === "edit" ? props.placeId : null;
  const draftOwner = props.mode === "edit" ? { userId: props.userId, placeId: props.placeId } : null;

  // Back from the pin screen: bring back what was typed before going there (#248). Null on the server and during
  // hydration, so the first paint matches; applied once, then dropped so it does not come back on a later visit.
  const storedDraft = useSyncExternalStore(
    noSubscription,
    () => (draftOwner ? readDraft(browserSession(), draftOwner) : null),
    () => null,
  );
  const [appliedDraft, setAppliedDraft] = useState<string | null>(null);
  // the draft this form just stored on its way out; a render before it unmounts must not take it back
  const [leftDraft, setLeftDraft] = useState<string | null>(null);
  if (storedDraft && storedDraft !== appliedDraft && storedDraft !== leftDraft) {
    setAppliedDraft(storedDraft);
    const draft = parseDraft(storedDraft);
    if (draft) {
      const resumed = resumeDraft(props.initial, draft);
      setValues(resumed.values);
      setOriginal(resumed.original);
    }
  }
  const ownerUser = draftOwner?.userId;
  useEffect(() => {
    if (ownerUser && editingId && appliedDraft) keepDraft(browserSession(), { userId: ownerUser, placeId: editingId }, null);
  }, [ownerUser, editingId, appliedDraft]);

  /** Keeps the unsaved typing for the trip to the pin screen. */
  const keepTyping = () => {
    if (draftOwner) setLeftDraft(keepDraft(browserSession(), draftOwner, draftOf(values, original)));
  };

  const set = <K extends keyof PlaceFormValues>(key: K, value: PlaceFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const hasLocation = values.lat != null && values.lng != null;

  function input() {
    return {
      name: values.name,
      method: props.method ?? "manual",
      city: values.city,
      address: values.address,
      typeId: values.typeId,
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
        () => addPlaceAction(props.listId, input(), WRITE_PROTOCOL),
        () => {
          tracking?.saved(props.listId);
          toast("به لیست اضافه شد");
          router.replace(`/l/${props.listId}`);
          router.refresh();
        },
      );
    } else {
      const placeId = props.placeId;
      run(
        () => editPlaceAction(placeId, input(), original, WRITE_PROTOCOL),
        () => {
          if (draftOwner) keepDraft(browserSession(), draftOwner, null);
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

  const shownName = values.name || "جای بدون اسم";
  const spot = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fill text-sub">
        <IconPin size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-semibold">{shownName}</p>
        <p className="truncate text-[13px] text-sub">{[values.address, values.city].filter(Boolean).join("، ") || "موقعیت روی نقشه ثبت شد"}</p>
      </div>
    </>
  );

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      {props.chosenFrom && hasLocation ? (
        <div className="flex items-center gap-3 border-b-[0.67px] border-line pb-3">
          {editingId ? (
            // Edit: the whole row opens the pin screen. At rest it looks exactly like the add form's row without
            // «تغییر» (owner, 2026-11-11). The negative margins only let the pressed fill reach the screen edges and
            // the hairline, square like other rows (DESIGN.md radius: 0 for rows); the layout does not move.
            <Link
              href={pinFromEdit(editingId)}
              onNavigate={keepTyping}
              aria-label={`تغییر موقعیت روی نقشه، ${shownName}`}
              className="-mx-4 -mb-3 -mt-2 flex min-w-0 flex-1 items-center gap-3 px-4 pb-3 pt-2 active:bg-fill"
            >
              {spot}
            </Link>
          ) : (
            <>
              {spot}
              <Link href={`/l/${props.listId}/add`} className="shrink-0 text-[15px] text-accent">
                تغییر
              </Link>
            </>
          )}
        </div>
      ) : null}

      {editingId && !hasLocation ? <NoSpotRow href={pinFromEdit(editingId)} onNavigate={keepTyping} /> : null}

      <Field label="اسم جا" htmlFor="place-name">
        <input
          id="place-name"
          value={values.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={120}
          className={inputClass}
          autoFocus={props.mode === "add" && !values.name}
        />
      </Field>

      {!props.chosenFrom || !hasLocation ? (
        <Field label="شهر یا محله (اختیاری)" htmlFor="place-city">
          <input id="place-city" value={values.city} onChange={(e) => set("city", e.target.value)} maxLength={80} className={inputClass} />
        </Field>
      ) : null}

      <fieldset className={props.trial ? styles.categories : "flex flex-col gap-2.5"}>
        <legend className="mb-1.5 text-[13px] text-sub">دسته‌بندی</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <Chip key={t.id} selected={values.typeId === t.id} onClick={() => set("typeId", values.typeId === t.id ? null : t.id)}>
              {t.name}
            </Chip>
          ))}
          <button type="button" onClick={() => setNewTypeOpen(true)} className={cx(chipClass(), "gap-1 bg-transparent text-accent")}>
            <IconPlus size={16} /> دسته‌بندی جدید
          </button>
        </div>
      </fieldset>

      <Field label="یادداشت (اختیاری)" htmlFor="place-note">
        <textarea
          id="place-note"
          value={values.note}
          onChange={(e) => set("note", e.target.value)}
          rows={3}
          maxLength={1000}
          className={cx(inputClass, "h-auto resize-none py-3")}
        />
      </Field>

      <Field label="لینک (اختیاری)" htmlFor="place-link">
        <input
          id="place-link"
          dir="ltr"
          value={values.sourceUrl}
          onChange={(e) => set("sourceUrl", e.target.value)}
          placeholder="https://…"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
        />
      </Field>

      <ErrorText>{error}</ErrorText>
      <Spacer />
      <Button className={props.trial ? styles.primary : undefined} type="submit" loading={pending} disabled={!values.name.trim()}>
        {props.mode === "add" ? "ذخیره" : "ذخیرهٔ تغییرها"}
      </Button>

      <Sheet open={newTypeOpen} onClose={() => setNewTypeOpen(false)} title="دسته‌بندی جدید">
        <form onSubmit={createType} className="flex flex-col gap-4">
          <input
            value={newTypeName}
            onChange={(e) => setNewTypeName(e.target.value)}
            maxLength={30}
            aria-label="اسم دسته‌بندی"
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
