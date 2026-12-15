"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { editVisitAction, markVisitedAction } from "@/app/actions/places";
import { addDays, formatDay, todayInTehran } from "@/lib/format";
import { JalaliDateField } from "./jalali-date-field";
import { Sheet } from "./sheet";
import { useToast } from "./toast";
import { useAction } from "./use-action";
import { Button, Chip, ErrorText, cx, inputClass } from "./ui";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

/** "We went": when, how it was (1 to 5 stars), a note, and whether to go again. Figma screen 16. */
export interface EditableVisit {
  id: string;
  visitedOn: string;
  rating: number | null;
  note: string | null;
  goAgain: boolean;
}

export function VisitSheet({
  placeId,
  placeName,
  open,
  onClose,
  editing,
}: {
  placeId: string;
  placeName: string;
  open: boolean;
  onClose: () => void;
  /** change an earlier visit instead of adding a new one */
  editing?: EditableVisit;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayInTehran();
  const [date, setDate] = useState(editing?.visitedOn ?? today);
  const [pickingDate, setPickingDate] = useState(Boolean(editing && editing.visitedOn !== today && editing.visitedOn !== addDays(today, -1)));
  const [rating, setRating] = useState(editing?.rating ?? 0);
  const [note, setNote] = useState(editing?.note ?? "");
  const [goAgain, setGoAgain] = useState(editing?.goAgain ?? false);
  const { pending, error, run } = useAction();

  function submit() {
    const input = { visitedOn: date, rating: rating || null, note, goAgain };
    run(
      () => (editing ? editVisitAction(editing.id, input, WRITE_PROTOCOL) : markVisitedAction(placeId, input, WRITE_PROTOCOL)),
      () => {
        toast(editing ? "تغییر ذخیره شد" : goAgain ? "ثبت شد؛ دوباره هم می‌ریم" : "ثبت شد؛ بردیمش به بخش «رفته‌ایم»");
        onClose();
        if (!editing) {
          setRating(0);
          setNote("");
          setGoAgain(false);
        }
        router.refresh();
      },
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? "ویرایش بازدید" : "چطور بود؟"}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <Button type="button" onClick={submit} loading={pending}>
            ثبت بازدید
          </Button>
        </>
      }
    >
      <p className="-mt-3 text-[15px] text-sub">{placeName}</p>

      <section className="flex flex-col gap-2">
        <h3 className="text-[13px] text-sub">کِی رفتید؟</h3>
        <div className="flex flex-wrap gap-2">
          <Chip selected={date === today && !pickingDate} onClick={() => { setDate(today); setPickingDate(false); }}>امروز</Chip>
          <Chip selected={date === addDays(today, -1) && !pickingDate} onClick={() => { setDate(addDays(today, -1)); setPickingDate(false); }}>دیروز</Chip>
          <Chip selected={pickingDate} onClick={() => setPickingDate(true)}>
            {pickingDate ? formatDay(date) : "تاریخ دیگه"}
          </Chip>
        </div>
        {pickingDate ? (
          <JalaliDateField value={date} max={today} onChange={setDate} label="تاریخ رفتن" />
        ) : (
          <p className="text-[13px] text-sub">{formatDay(date)}</p>
        )}
      </section>

      <section className="flex flex-col items-center gap-1" aria-label="امتیاز">
        <div className="flex gap-1" dir="ltr">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`${i} ستاره`}
              aria-pressed={rating >= i}
              onClick={() => setRating(rating === i ? 0 : i)}
              className="p-0.5"
            >
              <svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor" className={rating >= i ? "text-ink" : "text-line"} aria-hidden>
                <path d="M12 2.8l2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" />
              </svg>
            </button>
          ))}
        </div>
        <p className="text-[13px] text-sub">امتیاز (اختیاری)</p>
      </section>

      <label className="-mb-2 text-[13px] text-sub" htmlFor="visit-note">
        یادداشت (اختیاری)
      </label>
      <textarea
        id="visit-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        maxLength={1000}
        className={cx(inputClass, "h-auto resize-none py-3")}
      />

      <div className="flex items-center justify-between gap-3">
        <span className="text-[17px]">دوباره هم بریم؟</span>
        <div className="flex gap-2">
          <Chip selected={goAgain} onClick={() => setGoAgain(true)}>آره</Chip>
          <Chip selected={!goAgain} onClick={() => setGoAgain(false)}>نه</Chip>
        </div>
      </div>
    </Sheet>
  );
}
