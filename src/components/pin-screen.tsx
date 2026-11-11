"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { setLocationAction } from "@/app/actions/places";
import { reverseGeocodeAction } from "@/app/actions/search";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";
import type { LatLng } from "@/lib/core/geo";
import type { PlaceSpot } from "@/lib/core/places";
import { withQuery } from "@/lib/filter-params";
import { IconLocate } from "./icons";
import { PinPicker } from "./map";
import { useToast } from "./toast";
import { useAction } from "./use-action";
import { useLocation } from "./use-location";
import { BackButton, Button, ErrorText, inputClass, Field } from "./ui";

type Props = { backHref: string; initial: LatLng | null } & (
  | { mode: "add"; listId: string }
  | {
      mode: "locate";
      placeId: string;
      placeName: string;
      /** the place's spot and address when this screen opened; the save is refused if they changed since */
      before: PlaceSpot;
      /** where a save goes: the screen that opened this one */
      doneHref: string;
    }
);

/**
 * The pin screen (Figma 25): the map moves under a pin in the middle; confirming either starts
 * a new place at that spot or sets the spot of an existing place.
 */
export function PinScreen(props: Props) {
  const router = useRouter();
  const toast = useToast();
  const { location, ready, request, status } = useLocation();
  const [point, setPoint] = useState<LatLng | null>(props.initial);
  const [label, setLabel] = useState<{ label: string; city: string | null } | null>(null);
  const [name, setName] = useState(props.mode === "locate" ? props.placeName : "");
  const [target, setTarget] = useState<LatLng | null>(null);
  const save = useAction();
  const lastLookup = useRef(0);

  useEffect(() => {
    if (!point) return;
    const id = ++lastLookup.current;
    const timer = setTimeout(async () => {
      try {
        const res = await reverseGeocodeAction(point.lat, point.lng);
        if (id === lastLookup.current) setLabel(res.ok ? res.data : null);
      } catch {
        if (id === lastLookup.current) setLabel(null);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [point]);

  // wait until the remembered location has been read, so the map opens in the right place
  const startAt = props.initial ?? location;
  if (!ready) return <div className="min-h-dvh" aria-busy />;

  async function locateMe() {
    const p = await request();
    if (p) setTarget({ ...p });
  }

  function confirm() {
    if (!point) return;
    if (props.mode === "add") {
      router.push(
        withQuery(`/l/${props.listId}/add/form`, {
          method: "map",
          name: name.trim(),
          address: label?.label,
          city: label?.city ?? undefined,
          lat: point.lat.toFixed(6),
          lng: point.lng.toFixed(6),
        }),
      );
    } else {
      const { placeId, before, doneHref } = props;
      save.run(
        () => setLocationAction(placeId, point.lat, point.lng, WRITE_PROTOCOL, before),
        () => {
          toast("موقعیت ذخیره شد");
          router.replace(doneHref);
          router.refresh();
        },
      );
    }
  }

  return (
    <main className="relative h-dvh min-h-[560px] overflow-hidden">
      <PinPicker initial={startAt} onMove={setPoint} target={target} className="absolute inset-0" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto rounded-full bg-page">
          <BackButton href={props.backHref} />
        </div>
        <div className="pointer-events-none min-w-0 flex-1 truncate rounded-[10px] bg-page px-3 py-2.5 text-[15px]">
          {label?.label ?? "نقشه رو جابه‌جا کن تا پین روی جای درست بیفته"}
        </div>
      </div>

      <div className="absolute inset-x-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col items-end gap-3">
        <button
          type="button"
          onClick={locateMe}
          aria-label="موقعیت من"
          className="grid h-12 w-12 place-items-center rounded-full bg-page text-ink active:bg-fill"
        >
          <IconLocate size={22} />
        </button>

        <div className="flex w-full flex-col gap-3 rounded-[10px] bg-page p-4">
          <p className="text-[13px] text-sub">موقعیت انتخاب‌شده</p>
          <p className="text-[17px] font-semibold">{label?.label ? `نزدیک ${label.label}` : "یه نقطه روی نقشه"}</p>
          {props.mode === "add" ? (
            <Field label="اسم جا" htmlFor="pin-name">
              <input id="pin-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={inputClass} />
            </Field>
          ) : null}
          {status === "denied" ? <p className="text-[13px] text-sub">اجازهٔ دسترسی به موقعیتت داده نشد. پین رو خودت روی نقشه بذار.</p> : null}
          <ErrorText>{save.error}</ErrorText>
          <Button type="button" onClick={confirm} loading={save.pending} disabled={!point || (props.mode === "add" && !name.trim())}>
            تأیید موقعیت
          </Button>
        </div>
      </div>
    </main>
  );
}
