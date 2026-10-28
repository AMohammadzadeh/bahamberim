"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestCodeAction } from "@/app/actions/auth";
import { Button, ErrorText, Field, Spacer, TextLink, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { withNext } from "@/lib/next-url";

export function EmailForm({
  initialEmail,
  next,
  passwordLogin,
}: {
  initialEmail: string;
  next: string | null;
  passwordLogin: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const { pending, error, run } = useAction();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => requestCodeAction(email),
      (data) => router.push(withNext(`/signin/code?email=${encodeURIComponent(data.email)}`, next)),
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 pt-6" noValidate>
      <Field label="ایمیل" htmlFor="email" hint="یه کد تأیید به ایمیلت می‌فرستیم؛ رمز عبور لازم نیست.">
        <input
          id="email"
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
          className={`${inputClass} border-2 border-accent py-[18px] text-lg font-medium`}
          autoFocus
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" loading={pending} disabled={!email.trim()}>
        ارسال کد تأیید
      </Button>
      {passwordLogin ? (
        <TextLink href={withNext("/signin/password", next)} tone="accent">
          ورود یا ساخت حساب با نام کاربری و رمز عبور
        </TextLink>
      ) : null}
      <p className="flex items-center justify-center gap-2 text-sm font-medium text-sub">
        ورود با شماره موبایل
        <span className="rounded-full bg-butter px-2.5 py-0.5 text-[11px] text-chip-ink">به‌زودی</span>
      </p>
      <Spacer />
      <p className="text-center text-xs text-sub">با ادامه دادن، قوانین و حریم خصوصی رو می‌پذیری</p>
    </form>
  );
}
