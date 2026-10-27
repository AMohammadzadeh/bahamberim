"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { requestCodeAction, verifyCodeAction } from "@/app/actions/auth";
import { Button, ErrorText, Spacer, cx } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { fa, toLatinDigits } from "@/lib/format";
import { withNext } from "@/lib/next-url";

const RESEND_SECONDS = 45;

export function CodeForm({
  email,
  next,
  length,
  mock,
  mockCode,
}: {
  email: string;
  next: string | null;
  length: number;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(() => Array(length).fill(""));
  const [active, setActive] = useState(0);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [notice, setNotice] = useState<string | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const { pending, error, setError, run } = useAction();

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  function submit(code: string) {
    run(
      () => verifyCodeAction(email, code),
      (data) => {
        const target = data.hasName ? (next ?? "/lists") : withNext("/onboarding/name", next);
        router.replace(target);
        router.refresh();
      },
    );
  }

  function setAt(index: number, value: string) {
    const clean = toLatinDigits(value).replace(/\D/g, "");
    const next = [...digits];
    if (clean.length > 1) {
      // pasted or auto-filled code
      for (let i = 0; i < length; i++) next[i] = clean[i] ?? "";
      setDigits(next);
      const last = Math.min(clean.length, length) - 1;
      inputs.current[last]?.focus();
      if (clean.length >= length) submit(next.join(""));
      return;
    }
    next[index] = clean;
    setDigits(next);
    setError(null);
    if (clean && index < length - 1) inputs.current[index + 1]?.focus();
    if (clean && next.every(Boolean)) submit(next.join(""));
  }

  function onKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }

  function resend() {
    setNotice(null);
    run(
      () => requestCodeAction(email),
      () => {
        setSeconds(RESEND_SECONDS);
        setDigits(Array(length).fill(""));
        inputs.current[0]?.focus();
        setNotice("کد جدید فرستاده شد");
      },
    );
  }

  const complete = digits.every(Boolean);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-col gap-2.5 pt-6">
        <h1 className="text-[28px] font-bold leading-tight">کد رو از ایمیلت وارد کن</h1>
        <p className="text-[15px] text-sub">کد {fa(length)} رقمی رو به این ایمیل فرستادیم:</p>
        <p dir="ltr" className="text-start text-base font-medium">
          {email}
        </p>
        <Link href={withNext(`/signin?email=${encodeURIComponent(email)}`, next)} className="text-sm font-medium text-accent">
          ویرایش ایمیل
        </Link>
      </div>

      <div dir="ltr" className="flex justify-center gap-2 pt-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={d}
            onChange={(e) => setAt(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onFocus={(e) => {
              setActive(i);
              e.target.select();
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={length}
            aria-label={`رقم ${fa(i + 1)}`}
            autoFocus={i === 0}
            disabled={pending}
            className={cx(
              "h-16 w-[49px] rounded-2xl bg-white text-center text-[26px] font-bold outline-none",
              active === i ? "border-2 border-accent" : "border border-line",
            )}
          />
        ))}
      </div>

      <ErrorText>{error}</ErrorText>
      {notice ? <p role="status" className="text-center text-sm text-ok">{notice}</p> : null}

      <div className="flex flex-col items-center gap-1.5 text-sm text-sub">
        {seconds > 0 ? (
          <p>ارسال دوباره کد تا {fa(`۰۰:${String(seconds).padStart(2, "0")}`)}</p>
        ) : (
          <button type="button" onClick={resend} disabled={pending} className="font-medium text-accent">
            ارسال دوباره کد
          </button>
        )}
        <p className="text-[13px]">ایمیل نیومد؟ پوشه‌ی اسپم رو هم نگاه کن</p>
      </div>

      {mock ? (
        <p className="rounded-2xl bg-butter px-4 py-3 text-center text-xs leading-6 text-chip-ink">
          حالت آزمایشی: ایمیلی فرستاده نمی‌شه و کد همیشه <span dir="ltr" className="font-bold">{mockCode}</span> است.
        </p>
      ) : null}

      <Spacer />
      <Button type="button" loading={pending} disabled={!complete} onClick={() => submit(digits.join(""))}>
        تأیید و ورود
      </Button>
    </div>
  );
}
