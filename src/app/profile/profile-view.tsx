"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction, saveNameAction, updateNotificationsAction } from "@/app/actions/auth";
import { Sheet } from "@/components/sheet";
import { Toggle } from "@/components/toggle";
import { useAction } from "@/components/use-action";
import { Avatar, Button, Card, Divider, ErrorText, Spacer, TextLink, inputClass } from "@/components/ui";

export function ProfileView({
  name,
  email,
  remindWeekly,
  notifyAdded,
}: {
  name: string;
  email: string;
  remindWeekly: boolean;
  notifyAdded: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [switches, setSwitches] = useState({ remindWeekly, notifyAdded });
  const save = useAction();
  const toggles = useAction();
  const logout = useAction();

  function setSwitch(key: "remindWeekly" | "notifyAdded", value: boolean) {
    const previous = switches;
    setSwitches({ ...switches, [key]: value });
    toggles.run(
      () => updateNotificationsAction({ [key]: value }),
      () => router.refresh(),
      () => setSwitches(previous), // put the switch back when saving failed
    );
  }

  return (
    <>
      <div className="flex flex-col items-center gap-1 pt-1">
        <Avatar name={name} tone="peach" size={72} />
        <p className="pt-1 text-xl font-bold">{name}</p>
        <p dir="ltr" className="text-sm text-sub">
          {email}
        </p>
      </div>

      <Card>
        <button type="button" onClick={() => setEditing(true)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start">
          <span className="text-[15px] font-medium">نام نمایشی</span>
          <span className="flex items-center gap-2 text-sm text-sub">
            {name}
            <span className="font-medium text-accent">تغییر</span>
          </span>
        </button>
        <Divider />
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-[15px] font-medium">ایمیل</span>
          <span dir="ltr" className="text-sm text-sub">
            {email}
          </span>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-[15px] font-medium">یادآوری آخر هفته</span>
          <Toggle label="یادآوری آخر هفته" checked={switches.remindWeekly} onChange={(v) => setSwitch("remindWeekly", v)} />
        </div>
        <Divider />
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-[15px] font-medium">وقتی همراهم جا اضافه می‌کنه</span>
          <Toggle label="ایمیل وقتی همراهم جا اضافه می‌کنه" checked={switches.notifyAdded} onChange={(v) => setSwitch("notifyAdded", v)} />
        </div>
      </Card>
      <ErrorText>{toggles.error}</ErrorText>

      <Spacer />
      <ErrorText>{logout.error}</ErrorText>
      <TextLink
        tone="danger"
        onClick={() =>
          logout.run(
            () => logoutAction(),
            () => {
              router.replace("/");
              router.refresh();
            },
          )
        }
      >
        خروج از حساب
      </TextLink>

      <Sheet open={editing} onClose={() => setEditing(false)} title="نام نمایشی">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.run(
              () => saveNameAction(draft),
              () => {
                setEditing(false);
                router.refresh();
              },
            );
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={40} className={inputClass} aria-label="نام نمایشی" autoFocus />
          <ErrorText>{save.error}</ErrorText>
          <Button type="submit" loading={save.pending} disabled={!draft.trim()}>
            ذخیره
          </Button>
        </form>
      </Sheet>
    </>
  );
}
