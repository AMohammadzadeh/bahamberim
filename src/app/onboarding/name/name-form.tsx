"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveNameAction } from "@/app/actions/auth";
import { Button, ErrorText, Field, Spacer, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";

export function NameForm({ next }: { next: string | null }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const { pending, error, run } = useAction();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => saveNameAction(name),
      () => {
        router.replace(next ?? "/lists");
        router.refresh();
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-bold leading-tight">اسمت چیه؟</h1>
        <p className="text-[15px] leading-7 text-sub">همراهت توی لیست‌ها با همین اسم می‌بینتت.</p>
      </div>
      <Field label="اسم" htmlFor="name">
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
          placeholder="مثلاً علی"
          className={`${inputClass} border-2 border-accent text-lg font-medium`}
          autoFocus
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Spacer />
      <Button type="submit" loading={pending} disabled={!name.trim()}>
        ادامه
      </Button>
    </form>
  );
}
