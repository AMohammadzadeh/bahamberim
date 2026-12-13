"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TELEGRAM_SUPPORT_URL } from "@/lib/telegram";
import { requestPasswordResetAction, resetPasswordAction } from "@/app/actions/password-auth";
import { Button, ErrorText, Field, Spacer, TextLink } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { toLatinDigits } from "@/lib/format";
import { PasswordInput, passwordFieldClass } from "../password-input";

/**
 * Only a support-approved recovery can attach a previously unlinked inbox.
 */
export function ResetForm({ next, mock, mockCode }: { next: string | null; mock: boolean; mockCode: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [approval, setApproval] = useState<string | null>(null);
  const send = useAction();
  const reset = useAction();

  if (sentTo === null) {
    return (
      <form
        className="flex flex-1 flex-col gap-4 pt-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          send.run(
            () => requestPasswordResetAction(email),
            (data) => setSentTo(data.email),
          );
        }}
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[26px] font-semibold">بازیابی رمز عبور</h1>
          <p className="text-sm leading-6 text-sub">{approval === null
            ? "ایمیلی رو بنویس که روی حسابت ثبت کردی."
            : "اول به پشتیبانی پیام بده. بعد از تأیید هویت، کلید بازیابی و ایمیلی رو که به پشتیبانی دادی اینجا بنویس. این ایمیل به حسابت اضافه می‌شه."}</p>
        </div>
        {approval !== null && (
          <>
            <a href={TELEGRAM_SUPPORT_URL} target="_blank" rel="noreferrer" className="text-accent underline">پیام به پشتیبانی در تلگرام</a>
            <Field label="کلید بازیابی" htmlFor="recovery-key" hint="کد تأیید ایمیل و رمزت رو به کسی نده.">
              <input disabled={send.pending} id="recovery-key" dir="ltr" type="password" autoComplete="off" value={approval}
                onChange={(e) => setApproval(e.target.value)} className={passwordFieldClass} />
            </Field>
          </>
        )}
        <Field label="ایمیل" htmlFor="reset-email">
          <input
            disabled={send.pending}
            id="reset-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={passwordFieldClass}
            autoFocus
          />
        </Field>
        <ErrorText>{send.error}</ErrorText>
        <Button type="submit" loading={send.pending} disabled={!email.trim() || approval?.trim() === ""}>
          ارسال کد تأیید
        </Button>
        <TextLink disabled={send.pending} onClick={() => {
          setApproval(approval === null ? "" : null);
          send.setError(null);
        }}>
          {approval === null ? "ایمیل ثبت نکردم" : "با ایمیل ثبت‌شده ادامه می‌دم"}
        </TextLink>
      </form>
    );
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4 pt-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        reset.run(
          () => resetPasswordAction({ email: sentTo, approval: approval?.trim(), code: toLatinDigits(code).trim(), password }),
          () => {
            router.replace(next ?? "/lists");
            router.refresh();
          },
        );
      }}
    >
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[26px] font-semibold">رمز عبور جدید</h1>
        <p className="text-sm leading-6 text-sub">
          کدی رو که به <span dir="ltr" className="font-semibold text-ink">{sentTo}</span> فرستادیم وارد کن.
        </p>
      </div>
      <Field label="کد تأیید" htmlFor="reset-code">
        <input
          id="reset-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={passwordFieldClass}
          autoFocus
        />
      </Field>
      <Field label="رمز عبور جدید" htmlFor="new-password" hint="حداقل ۸ کاراکتر.">
        <PasswordInput id="new-password" value={password} onChange={setPassword} autoComplete="new-password" />
      </Field>
      <ErrorText>{reset.error}</ErrorText>
      <Button type="submit" loading={reset.pending} disabled={!code.trim() || !password}>
        تغییر رمز و ورود
      </Button>
      <TextLink
        disabled={reset.pending}
        onClick={() => {
          setSentTo(null);
          setCode("");
          reset.setError(null);
        }}
      >
        {approval === null ? "ایمیل رو اشتباه زدم" : "ویرایش ایمیل یا کلید بازیابی"}
      </TextLink>
      <Spacer />
      <p className="text-center text-[13px] text-sub">ایمیل نیومد؟ پوشهٔ اسپم رو هم نگاه کن.</p>
      {mock ? (
        <p className="rounded-[10px] bg-fill px-4 py-3 text-center text-xs leading-6 text-ink">
          حالت آزمایشی: ایمیلی فرستاده نمی‌شه و کد همیشه <span dir="ltr" className="font-semibold">{mockCode}</span> است.
        </p>
      ) : null}
    </form>
  );
}
