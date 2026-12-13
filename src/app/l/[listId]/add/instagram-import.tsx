"use client";

import { useEffect, useState } from "react";
import { instagramAction } from "@/app/actions/instagram";
import { instagramInteraction } from "@/lib/instagram-signal";
import { IconCamera, IconCopy } from "@/components/icons";
import { Button, ErrorText, inputClass } from "@/components/ui";

type Step =
  | { status: "idle" | "expired" }
  | { status: "waiting" | "paired"; code: string; key: string }
  | { status: "ready"; query: string; attempt?: string };

export function InstagramImport({ listId, onSearch, onFallback }: {
  listId: string; onSearch: (q: string, attempt?: string) => void; onFallback: () => void;
}) {
  const [step, setStep] = useState<Step>({ status: "idle" });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const rendered = step.status === "ready" ? step.attempt : undefined;
  useEffect(() => {
    if (rendered) void instagramInteraction({ list: listId, attempt: rendered, action: "shown" }).catch(() => {});
  }, [rendered, listId]);

  async function run(action: "start" | "check" | "cancel") {
    setBusy(true);
    setError("");
    try {
      const input = action === "start" ? { listId, action }
        : "key" in step ? { listId, action, key: step.key } : null;
      if (!input) return;
      const result = await instagramAction(input);
      if (!result.ok) return setError(result.error);
      const data = result.data;
      if (data.status === "search") {
        setStep({ status: "idle" });
        onFallback();
        return;
      }
      if (action === "cancel") setStep({ status: "idle" });
      else if (data.status === "ready" || data.status === "expired") setStep(data);
      else {
        if (action === "start") setCopied(false);
        else if (data.status === step.status) setError("هنوز نرسیده. چند لحظه دیگه دوباره بررسی کن.");
        if (data.status === "started") setStep({ ...data, status: "waiting" });
        else if ("code" in step) setStep({ ...step, status: data.status });
      }
    } catch {
      setError("ارتباط برقرار نشد. دوباره امتحان کن.");
    } finally {
      setBusy(false);
    }
  }

  if (step.status === "idle") return (
    <li>
      <button type="button" disabled={busy} onClick={() => run("start")}
        className="flex w-full items-center gap-3 ps-4 text-start active:bg-fill">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fill text-ink"><IconCamera /></span>
        <span className="min-w-0 flex-1 border-b-[0.67px] border-line py-3 pe-4">
          <span className="block text-[17px]">از اینستاگرام اضافه کن</span>
          <span className="block text-[13px] text-sub">{busy ? "در حال گرفتن کد…" : "اسم جا رو از روی پست یا ریلز پیدا کن."}</span>
        </span>
      </button>
      {error && <div className="mx-4"><ErrorText>{error}</ErrorText></div>}
    </li>
  );

  return (
    <li className="mx-4 flex flex-col gap-3 border-b border-line py-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">افزودن از اینستاگرام</h2>
        <button type="button" className="min-h-11 text-[15px] text-accent" disabled={busy}
          onClick={() => {
            if ("code" in step) void run("cancel");
            else {
              if (rendered) void instagramInteraction({ list: listId, attempt: rendered, action: "discard" }).catch(() => {});
              setStep({ status: "idle" });
              setError("");
            }
          }}>انصراف</button>
      </div>
      {step.status === "expired" ? (
        <>
          <p>این کد دیگه معتبر نیست. برای شروع دوباره کد بگیر.</p>
          <Button loading={busy} onClick={() => run("start")}>گرفتن کد جدید</Button>
        </>
      ) : step.status === "ready" ? (
        <form className="flex flex-col gap-3" onSubmit={(e) => {
          e.preventDefault();
          if (step.query.trim().length >= 2) { setStep({ status: "idle" }); setError(""); onSearch(step.query.trim(), step.attempt); }
        }}>
          <label className="text-[13px] text-sub" htmlFor="venue-query">{step.query ? "اسم جا رو بررسی کن" : "اسم جا رو بنویس"}</label>
          <input id="venue-query" dir="auto" className={inputClass} value={step.query} maxLength={80}
            onChange={(e) => setStep({ ...step, query: e.target.value })} />
          <p className="text-[14px] leading-6 text-sub">از بین نتیجه‌های نقشه جا رو انتخاب کن. قبل از ذخیره، جایی رو که انتخاب کردی بررسی کن.</p>
          <Button type="submit" disabled={step.query.trim().length < 2}>جست‌وجو روی نقشه</Button>
        </form>
      ) : (
        <>
          <p className="text-[15px] leading-6">
            {step.status === "waiting" ? "اول این کد رو در دایرکت بفرست، بعد یک پست یا ریلز رو برای همین حساب بفرست." :
              "کد رسید. با همون حساب، یک پست یا ریلز بفرست."}
          </p>
          <p dir="ltr" className="text-center font-semibold">@bahamberim.app</p>
          {step.status === "waiting" && (
            <div className="flex items-center justify-between gap-2 rounded-[10px] bg-fill px-3">
              <code dir="ltr" className="select-all break-all text-[15px]">{step.code}</code>
              <button type="button" className="flex min-h-12 shrink-0 items-center gap-1 text-[14px] text-ink"
                onClick={async () => {
                  try { await navigator.clipboard.writeText(step.code); setCopied(true); setError(""); }
                  catch { setError("کد رو انتخاب و کپی کن."); }
                }}><IconCopy size={17} className="text-ink" />{copied ? "کپی شد" : "کپی کد"}</button>
            </div>
          )}
          <p className="text-[14px] leading-6 text-sub">فقط کد خودت رو بفرست. بعد از فرستادن پست یا ریلز، به همین صفحه برگرد.</p>
          <Button loading={busy} onClick={() => run("check")}>بررسی پیام</Button>
        </>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
