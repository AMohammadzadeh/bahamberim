"use client";

import { LegalFooter } from "@/components/legal-footer";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { passwordLoginAction, registerAction, requestSignupCodeAction } from "@/app/actions/password-auth";
import { Button, ErrorText, Field, Spacer, TextLink } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { toLatinDigits } from "@/lib/format";
import { withNext } from "@/lib/next-url";
import { PasswordInput, passwordFieldClass as fieldClass } from "./password-input";

type Mode = "login" | "register";

/**
 * Username-and-password sign-in and sign-up, until email and phone codes are the main way in.
 * Sign-up asks for an email too and makes the account only after the code sent there is typed
 * back, so every new account can get its password back.
 */
export function PasswordForm({
  initialMode,
  next,
  mock,
  mockCode,
}: {
  initialMode: Mode;
  next: string | null;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const { pending, error, setError, run } = useAction();
  const registering = mode === "register";

  function done() {
    router.replace(next ?? "/lists");
    router.refresh();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (registering) run(() => requestSignupCodeAction({ username, name, password, email }), (data) => setSentTo(data.email));
    else run(() => passwordLoginAction({ username, password }), done);
  }

  function switchMode(to: Mode) {
    setMode(to);
    setError(null);
  }

  if (registering && sentTo !== null) {
    return (
      <form
        className="flex flex-1 flex-col gap-4 pt-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(() => registerAction({ username, name, password, email: sentTo, code: toLatinDigits(code).trim() }), done);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[26px] font-semibold">تأیید ایمیل</h1>
          <p className="text-sm leading-6 text-sub">
            کدی رو که به <span dir="ltr" className="font-semibold text-ink">{sentTo}</span> فرستادیم وارد کن.
          </p>
        </div>
        <Field label="کد تأیید" htmlFor="signup-code">
          <input
            id="signup-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={fieldClass}
            autoFocus
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" loading={pending} disabled={!code.trim()}>
          تأیید و ساخت حساب
        </Button>
        <TextLink
          onClick={() => {
            setSentTo(null);
            setCode("");
            setError(null);
          }}
        >
          ایمیل رو اشتباه زدم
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

  const ready = username.trim() && password && (!registering || (name.trim() && email.trim()));

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 pt-2" noValidate>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[26px] font-semibold">{registering ? "ساخت حساب" : "ورود با نام کاربری"}</h1>
        {registering ? null : <p className="text-sm leading-6 text-sub">نام کاربری و رمز عبوری که ساختی رو وارد کن.</p>}
      </div>

      {registering ? (
        <Field label="اسمت" htmlFor="display-name" hint="همراهت توی لیست همین اسم رو می‌بینه.">
          <input
            id="display-name"
            name="name"
            autoComplete="name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={fieldClass}
          />
        </Field>
      ) : null}

      <Field
        label="نام کاربری"
        htmlFor="username"
        hint={registering ? "۳ تا ۲۴ کاراکتر: حرف انگلیسی، عدد، نقطه و زیرخط." : undefined}
      >
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          dir="ltr"
          maxLength={64}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={fieldClass}
          autoFocus
        />
      </Field>

      <Field label="رمز عبور" htmlFor="password" hint={registering ? "حداقل ۸ کاراکتر." : undefined}>
        <PasswordInput
          id="password"
          value={password}
          onChange={setPassword}
          autoComplete={registering ? "new-password" : "current-password"}
        />
      </Field>

      {registering ? (
        <Field label="ایمیل" htmlFor="signup-email" hint="اگه رمزت یادت رفت، با همین ایمیل برش می‌گردونی.">
          <input
            id="signup-email"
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
            className={fieldClass}
          />
        </Field>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <Button type="submit" loading={pending} disabled={!ready}>
        {registering ? "ارسال کد تأیید" : "ورود"}
      </Button>
      {registering ? null : (
        <TextLink href={withNext("/signin/password/reset", next)}>رمز عبور رو فراموش کردی؟</TextLink>
      )}
      <TextLink onClick={() => switchMode(registering ? "login" : "register")}>
        {registering ? "قبلاً حساب ساختی؟ وارد شو" : "حساب نداری؟ بساز"}
      </TextLink>
      <Spacer />
      <div>
        <p className="text-center text-[13px] text-sub">پیش از ادامه، حریم خصوصی و شرایط استفاده رو بخون.</p>
        <LegalFooter />
      </div>
    </form>
  );
}
