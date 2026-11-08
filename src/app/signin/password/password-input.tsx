"use client";

import { useState } from "react";
import { inputClass } from "@/components/ui";

export const passwordFieldClass = `${inputClass} border-2 border-line py-4 text-base font-semibold focus:border-accent`;

/** A password box with a show/hide switch, shared by sign-in, sign-up and password reset. */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        dir="ltr"
        maxLength={128}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${passwordFieldClass} pr-20`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-pressed={show}
        className="absolute inset-y-0 right-3 px-2 text-sm font-semibold text-accent"
      >
        {show ? "پنهان" : "نمایش"}
      </button>
    </div>
  );
}
