"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ErrorText, Field, Spacer, inputClass } from "@/components/ui";

/** Pulls the token out of a pasted invite link (or accepts the bare token). */
function extractToken(text: string): string | null {
  const value = text.trim();
  if (!value) return null;
  const match = /\/join\/([A-Za-z0-9_-]+)/.exec(value);
  if (match) return match[1];
  return /^[A-Za-z0-9_-]{8,}$/.test(value) ? value : null;
}

export function JoinPasteForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const token = extractToken(text);
    if (!token) {
      setError("این یه لینک دعوت درست نیست");
      return;
    }
    router.push(`/join/${token}`);
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <p className="text-[15px] leading-7 text-sub">لینکی که دوستت برات فرستاده رو اینجا بچسبون.</p>
      <Field label="لینک دعوت" htmlFor="invite-link">
        <input
          id="invite-link"
          dir="ltr"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder="https://…/join/…"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
          autoFocus
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Spacer />
      <Button type="submit" disabled={!text.trim()}>
        ادامه
      </Button>
    </form>
  );
}
