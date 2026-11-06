"use client";

import { LegalFooter } from "@/components/legal-footer";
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
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4" noValidate>
      <Field label="ایمیل" htmlFor="email">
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
          className={inputClass}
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
      <Spacer />
      <div>
        <p className="text-center text-[13px] text-sub">پیش از ادامه، حریم خصوصی و شرایط استفاده رو بخون.</p>
        <LegalFooter />
      </div>
    </form>
  );
}
