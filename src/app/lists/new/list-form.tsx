"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createListAction } from "@/app/actions/lists";
import { IconPlus } from "@/components/icons";
import { Button, Chip, ErrorText, Field, Spacer, chipClass, cx, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";
import type { Audience } from "@/lib/db/schema";
import { AUDIENCE_LABEL } from "@/lib/format";

interface TypeChoice {
  name: string;
  icon: string;
  selected: boolean;
}

export function ListForm({ defaultTypes }: { defaultTypes: { name: string; icon: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [audience, setAudience] = useState<Audience>("partner");
  const [types, setTypes] = useState<TypeChoice[]>(defaultTypes.map((t) => ({ ...t, selected: true })));
  const [adding, setAdding] = useState(false);
  const [newType, setNewType] = useState("");
  const { pending, error, run } = useAction();

  function addType() {
    const value = newType.trim();
    if (!value) {
      setAdding(false);
      return;
    }
    if (!types.some((t) => t.name === value)) setTypes([...types, { name: value, icon: "pin", selected: true }]);
    setNewType("");
    setAdding(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(
      () =>
        createListAction({
          name,
          audience,
          types: types.filter((t) => t.selected).map(({ name, icon }) => ({ name, icon })),
        }),
      ({ listId }) => router.replace(`/l/${listId}`),
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      <Field label="اسم لیست" htmlFor="list-name">
        <input
          id="list-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="مثلاً با سارا"
          className={cx(inputClass, "border-2 border-accent text-[17px] font-medium")}
          autoFocus
        />
      </Field>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">این لیست برای کیه؟</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(AUDIENCE_LABEL) as Audience[]).map((a) => (
            <Chip key={a} selected={audience === a} onClick={() => setAudience(a)}>
              {AUDIENCE_LABEL[a]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">نوع جاها</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <Chip
              key={t.name}
              selected={t.selected}
              onClick={() => setTypes(types.map((x) => (x.name === t.name ? { ...x, selected: !x.selected } : x)))}
            >
              {t.name}
            </Chip>
          ))}
          {adding ? (
            <input
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              onBlur={addType}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addType();
                }
              }}
              maxLength={30}
              placeholder="اسم نوع"
              aria-label="اسم نوع جدید"
              className="w-32 rounded-full border-2 border-accent bg-white px-4 py-1.5 text-sm outline-none"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={cx(chipClass(), "gap-1 border border-dashed border-accent bg-transparent text-accent")}
            >
              <IconPlus size={16} /> نوع جدید
            </button>
          )}
        </div>
        <p className="text-xs text-sub">بعداً هم می‌تونی نوع‌ها رو توی تنظیمات لیست عوض کنی</p>
      </fieldset>

      <ErrorText>{error}</ErrorText>
      <Spacer />
      <p className="text-center text-[13px] text-sub">بعد از ساخت لیست، می‌تونی همراهت رو با لینک دعوت کنی</p>
      <Button type="submit" loading={pending} disabled={!name.trim()}>
        ساخت لیست
      </Button>
    </form>
  );
}
