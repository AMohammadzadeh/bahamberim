"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addPlaceAction } from "@/app/actions/places";
import { searchPlacesAction } from "@/app/actions/search";
import { ListForm } from "@/app/lists/new/list-form";
import { IconLink, IconPin, IconSearch } from "@/components/icons";
import { useToast } from "@/components/toast";
import { Button, ErrorText, Field, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { useLocation } from "@/components/use-location";
import type { PlaceResult } from "@/lib/core/search";
import { instagramShare } from "@/lib/instagram-share";
import { PLACE_NAME_MAX } from "@/lib/place-name";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

type Destination = { id: string; name: string };
type Props = {
  lists: Destination[];
  preferred?: string;
  initial: { url: string; name: string; invalid: boolean };
  defaultTypes: { name: string; icon: string }[];
};

export function ShareForm({ lists, preferred, initial, defaultTypes }: Props) {
  const [paste, setPaste] = useState("");
  const [share, setShare] = useState(initial.url ? initial : null);
  const [created, setCreated] = useState<Destination | null>(null);
  const [invalid, setInvalid] = useState(initial.invalid);

  if (!share) {
    return (
      <form className="flex flex-col gap-5" onSubmit={(event) => {
        event.preventDefault();
        const parsed = instagramShare({ text: paste });
        if (parsed) setShare({ ...parsed, invalid: false });
        else setInvalid(true);
      }}>
        <Field label="لینک ریلز یا پست" htmlFor="instagram">
          <input id="instagram" dir="ltr" value={paste} className={inputClass} autoFocus
            placeholder="https://…" onChange={event => {
              setPaste(event.target.value);
              setInvalid(false);
            }} />
        </Field>
        <ErrorText>{invalid ? "لینک ریلز یا پست اینستاگرام رو پیدا نکردیم. لینک رو از اینستاگرام کپی کن و اینجا بچسبون." : null}</ErrorText>
        <Button type="submit" disabled={!paste.trim()}>ادامه</Button>
      </form>
    );
  }

  return (
    <>
      <a href={share.url} target="_blank" rel="noopener noreferrer" dir="ltr"
        className="flex min-h-11 items-center gap-2 border-b-[0.67px] border-line pb-2 text-[15px] text-accent">
        <IconLink size={20} className="shrink-0 text-sub" />
        <span className="truncate">{share.url.slice("https://www.".length)}</span>
      </a>
      {!lists.length && !created ? (
        <>
          <p>برای ذخیرهٔ این جا، اول یه لیست بساز.</p>
          <ListForm defaultTypes={defaultTypes} onCreatedAction={setCreated} />
        </>
      ) : (
        <SavePlace lists={created ? [created] : lists} preferred={preferred} share={share} />
      )}
    </>
  );
}

function SavePlace({ lists, preferred, share }: {
  lists: Destination[];
  preferred?: string;
  share: { url: string; name: string };
}) {
  const router = useRouter();
  const toast = useToast();
  const { location } = useLocation();
  const [listId, setListId] = useState(preferred ?? (lists.length === 1 ? lists[0].id : ""));
  const [name, setName] = useState(share.name);
  const [spot, setSpot] = useState<PlaceResult | null>(null);
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const search = useAction();
  const save = useAction("نتیجهٔ ذخیره مشخص نشد. لیست رو بررسی کن.");

  // Only send a hint to the search provider when the person asks.
  function find() {
    setResults(null);
    search.run(() => searchPlacesAction(name.trim(), location ?? undefined), setResults);
  }

  function submit() {
    save.run(() => addPlaceAction(listId, {
      name, sourceUrl: share.url, method: spot ? "search" : "manual",
      lat: spot?.lat, lng: spot?.lng, city: spot?.city, address: spot?.address,
    }, WRITE_PROTOCOL), () => {
      toast("به لیست اضافه شد");
      router.replace(`/l/${listId}`);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Field label="اسم جا" htmlFor="shared-name">
        <input id="shared-name" className={inputClass} maxLength={PLACE_NAME_MAX} value={name}
          autoFocus={!name} disabled={search.pending || save.pending}
          enterKeyHint="search" onKeyDown={event => {
            if (event.key === "Enter" && name.trim().length >= 2 && !spot) find();
          }} onChange={event => {
            setName(event.target.value);
            setSpot(null);
            setResults(null);
            search.setError(null);
          }} />
      </Field>
      {spot ? (
        <div className="flex items-center gap-2 text-[15px]">
          <IconPin size={20} className="shrink-0" />
          <span className="flex-1">{[spot.address, spot.city].filter(Boolean).join("، ") || spot.name}</span>
          <button type="button" className="min-h-11 text-accent" disabled={save.pending}
            onClick={() => setSpot(null)}>تغییر</button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Button type="button" variant="secondary" loading={search.pending} onClick={find}
            disabled={name.trim().length < 2 || save.pending}>
            <IconSearch size={20} /> جست‌وجو روی نقشه
          </Button>
          <ErrorText>{search.error ? "جست‌وجو انجام نشد. دوباره امتحان کن یا بدون موقعیت ذخیره کن." : null}</ErrorText>
          {results?.length ? (
            <ul aria-label="نتیجه‌های جست‌وجو">
              {results.map((result, index) => (
                <li key={index}>
                  <button type="button" className="flex w-full items-center gap-3 border-b-[0.67px] border-line py-3 text-start active:bg-fill"
                    disabled={save.pending} onClick={() => {
                      setName(result.name);
                      setSpot(result);
                      setResults(null);
                    }}>
                    <IconPin size={20} className="shrink-0 text-sub" />
                    <span>{result.name}<span className="block text-[13px] text-sub">{[result.address, result.city].filter(Boolean).join("، ")}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-[13px] text-sub">{results?.length === 0 ? "جایی با این اسم پیدا نکردیم. " : ""}می‌تونی بدون موقعیت هم ذخیره کنی.</p>
        </div>
      )}
      <Field label="لیست" htmlFor="shared-list">
        <select id="shared-list" value={listId} className={inputClass} disabled={save.pending}
          onChange={event => setListId(event.target.value)}>
          {!listId ? <option value="" disabled>لیست رو انتخاب کن</option> : null}
          {lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
        </select>
      </Field>
      <ErrorText>{save.error}</ErrorText>
      <Button type="button" loading={save.pending} disabled={!listId || !name.trim() || search.pending} onClick={submit}>ذخیره</Button>
    </div>
  );
}
