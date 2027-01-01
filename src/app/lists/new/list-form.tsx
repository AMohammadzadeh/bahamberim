"use client";

import styles from "@/components/trial/trial.module.css";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createListAction } from "@/app/actions/lists";
import { IconPlus } from "@/components/icons";
import { Button, Chip, ErrorText, Field, Spacer, chipClass, cx, inputClass } from "@/components/ui";
import { LIST_NAME_MAX } from "@/lib/list-name";
import { useAction } from "@/components/use-action";

interface TypeChoice {
  name: string;
  icon: string;
  selected: boolean;
}

export function ListForm({ defaultTypes, trial }: { trial?: boolean; defaultTypes: { name: string; icon: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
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
          types: types.filter((t) => t.selected).map(({ name, icon }) => ({ name, icon })),
        }),
      ({ listId }) => router.replace(`/l/${listId}`),
    );
  }

  return (
    <form aria-busy={pending} onSubmit={submit} className="flex flex-1 flex-col gap-5">
      <Field label="اسم لیست" htmlFor="list-name">
        <input
          id="list-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIST_NAME_MAX}
          className={inputClass}
          autoFocus
        />
      </Field>

      {!trial && <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1.5 text-[13px] text-sub">دسته‌بندی‌ها</legend>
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
              aria-label="اسم دسته‌بندی جدید"
              className="h-9 w-32 rounded-full border-[1.5px] border-accent bg-page px-4 text-sm outline-none"
              autoFocus
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={cx(chipClass(), "gap-1 bg-transparent text-accent")}
            >
              <IconPlus size={16} /> دسته‌بندی جدید
            </button>
          )}
        </div>
        <p className="text-[13px] text-sub">بعداً هم می‌تونی دسته‌بندی‌ها رو توی تنظیمات لیست عوض کنی.</p>
      </fieldset>}

      <ErrorText>{error}</ErrorText>
      {!trial && <Spacer />}
      {!trial && <p className="text-center text-[13px] text-sub">بعد از ساخت لیست، می‌تونی بقیه رو با لینک دعوت به لیست بیاری.</p>}
      <Button className={trial ? styles.primary : undefined} type="submit" loading={pending} disabled={!name.trim()}>
        ساخت لیست
      </Button>
    </form>
  );
}
