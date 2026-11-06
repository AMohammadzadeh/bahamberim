"use client";

import { LegalFooter } from "@/components/legal-footer";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { passwordLoginAction, registerAction } from "@/app/actions/password-auth";
import { Button, ErrorText, Field, Spacer, TextLink, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";

type Mode = "login" | "register";

const fieldClass = `${inputClass} border-2 border-line py-4 text-base font-semibold focus:border-accent`;

/** Username-and-password sign-in and sign-up, until email and phone codes are the main way in. */
export function PasswordForm({ initialMode, next }: { initialMode: Mode; next: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { pending, error, setError, run } = useAction();
  const registering = mode === "register";

  function done() {
    router.replace(next ?? "/lists");
    router.refresh();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (registering) run(() => registerAction({ username, name, password }), done);
    else run(() => passwordLoginAction({ username, password }), done);
  }

  function switchMode(to: Mode) {
    setMode(to);
    setError(null);
  }

  const ready = username.trim() && password && (!registering || name.trim());

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 pt-2" noValidate>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[26px] font-semibold">{registering ? "ساخت حساب" : "ورود با نام کاربری"}</h1>
        <p className="text-sm leading-6 text-sub">
          {registering
            ? "فقط یه نام کاربری و رمز عبور لازمه. هر وقت خواستی از صفحهٔ «حساب من» ایمیل هم اضافه کن."
            : "نام کاربری و رمز عبوری که ساختی رو وارد کن."}
        </p>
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
          placeholder="sara_m"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={fieldClass}
          autoFocus
        />
      </Field>

      <Field
        label="رمز عبور"
        htmlFor="password"
        hint={registering ? "حداقل ۸ کاراکتر. اگه فراموشش کنی فعلاً راهی برای بازیابی نیست، پس جایی یادداشتش کن." : undefined}
      >
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${fieldClass} pr-20`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-3 px-2 text-sm font-semibold text-accent"
          >
            {showPassword ? "پنهان" : "نمایش"}
          </button>
        </div>
      </Field>

      <ErrorText>{error}</ErrorText>
      <Button type="submit" loading={pending} disabled={!ready}>
        {registering ? "ساخت حساب" : "ورود"}
      </Button>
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
