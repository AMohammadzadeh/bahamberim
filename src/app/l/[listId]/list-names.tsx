"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { renameListAction, setPersonalListNameAction } from "@/app/actions/lists";
import { IconLink, IconLock, IconPlus } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { Avatar, Button, ErrorText, cx, inputClass, settingsRow } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { LIST_NAME_MAX } from "@/lib/list-name";
import type { Scale } from "@/lib/type-colors";

type Scope = "personal" | "shared";

type ListNamesProps = {
  listId: string;
  sharedName: string;
  personalName: string | null;
  suggestion: string | null;
  scale: Scale;
} & ({ surface: "title"; toastLift: number } | { surface: "settings"; isCreator: boolean });

export function ListNames(props: ListNamesProps) {
  const { listId, sharedName, personalName, suggestion, scale } = props;
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const toast = useToast();
  const [scope, setScope] = useState<Scope | null>(null);
  const [draft, setDraft] = useState("");
  const { run, pending, error, setError } = useAction();
  const personal = scope === "personal";
  const title = personal ? "نام لیست برای من (اختیاری)" : "نام مشترک لیست";
  const value = draft.trim();
  const resetting = personal && !!personalName && !value;

  function open(next: Scope) {
    setDraft(next === "personal" ? personalName ?? "" : sharedName);
    setError(null);
    setScope(next);
  }

  return (
    <>
      {props.surface === "title" ? (
        <h1 className="min-w-0 text-[28px] font-semibold leading-snug">
          <button
            type="button"
            aria-haspopup="dialog"
            title="ویرایش نام لیست برای من"
            className="block min-h-11 min-w-11 max-w-full cursor-pointer truncate rounded-[10px] text-start active:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => open("personal")}
          >
            {personalName ?? sharedName}
          </button>
        </h1>
      ) : (
        <NameRows {...props} open={open} />
      )}

      <Sheet open={scope !== null} onClose={() => !pending && setScope(null)} title={title}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!scope || pending) return;
            run(
              () => personal ? setPersonalListNameAction({ listId, name: value }) : renameListAction(listId, value),
              () => {
                setScope(null);
                const message = resetting ? "نام مشترک برگشت" : personal ? "این اسم فقط برای تو ذخیره شد" : "نام مشترک تغییر کرد";
                toast(message, { duration: 2600, lift: props.surface === "title" ? props.toastLift : 0 });
                router.refresh();
              },
            );
          }}
        >
          <input
            ref={input}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={LIST_NAME_MAX}
            className={inputClass}
            aria-label={title}
            aria-describedby="name-hint"
            autoComplete="off"
            disabled={pending}
          />
          {personal ? (
            <div className="order-first flex items-center gap-3">
              <Avatar name={value || sharedName} scale={scale} size={60} />
              <div className="min-w-0">
                <p className="truncate text-[17px] font-semibold">{value || sharedName}</p>
                <p id="name-hint" className="flex items-center gap-1 text-[13px] text-sub">
                  {value ? <><IconLock size={15} /> فقط تو این اسم رو می‌بینی.</> : "نام مشترک لیست"}
                </p>
              </div>
              {!value && !personalName && suggestion && suggestion !== sharedName ? (
                <button
                  type="button"
                  className="ms-auto flex min-h-11 max-w-[42%] shrink-0 items-center text-[14px]"
                  onClick={() => {
                    setDraft(suggestion);
                    input.current?.focus();
                  }}
                >
                  <span className="flex min-w-0 items-center gap-1 rounded-full bg-fill px-3 py-2">
                    <IconPlus size={16} className="shrink-0" />
                    <bdi className="truncate">{suggestion}</bdi>
                  </span>
                </button>
              ) : null}
            </div>
          ) : (
            <p id="name-hint" className="order-first text-[15px] text-sub">این اسم توی لینک دعوت و برای اعضایی که اسم جدا انتخاب نکردن نمایش داده می‌شه.</p>
          )}
          {personal ? (
            <div className="flex items-center gap-2 text-[13px] text-sub">
              <IconLink size={18} className="shrink-0" />
              <span className="shrink-0">نام روی لینک دعوت</span>
              <bdi className="ms-auto truncate text-[15px] text-ink">{sharedName}</bdi>
            </div>
          ) : null}
          <ErrorText>{error}</ErrorText>
          <Button
            type="submit"
            loading={pending}
            disabled={personal ? value === (personalName ?? "") : !value || value === sharedName}
          >
            {resetting ? "برگشت به نام مشترک" : "ذخیره"}
          </Button>
          {personal && personalName && value ? (
            <button
              type="button"
              className="min-h-11 text-[15px] text-accent"
              disabled={pending}
              onClick={() => {
                setDraft("");
                input.current?.focus();
              }}
            >
              استفاده از نام مشترک
            </button>
          ) : null}
        </form>
      </Sheet>
    </>
  );
}

function NameRows({
  sharedName, personalName, scale, isCreator, open,
}: Pick<ListNamesProps, "sharedName" | "personalName" | "scale"> & {
  isCreator: boolean;
  open: (scope: Scope) => void;
}) {
  return (
    <>
      <button type="button" className={settingsRow} onClick={() => open("personal")}>
        <span className="relative shrink-0">
          <Avatar name={personalName ?? sharedName} scale={scale} size={48} />
          <span className="absolute -bottom-0.5 -end-1 grid size-5 place-items-center rounded-full bg-page text-sub">
            <IconLock size={15} />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px]">نام لیست برای من</span>
          <span className="block truncate text-[13px] text-sub">{personalName ?? "فقط تو این اسم رو می‌بینی."}</span>
        </span>
        <span className="shrink-0 text-[15px] text-accent">{personalName ? "تغییر" : "انتخاب"}</span>
      </button>
      <button
        type="button"
        disabled={!isCreator}
        onClick={() => open("shared")}
        className={cx(settingsRow, "disabled:cursor-default")}
      >
        <span className="grid size-12 shrink-0 place-items-center text-sub"><IconLink /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px]">نام مشترک لیست</span>
          <span className="block truncate text-[13px] text-sub">{sharedName}</span>
        </span>
        {isCreator ? <span className="shrink-0 text-[15px] text-accent">تغییر</span> : null}
      </button>
    </>
  );
}
