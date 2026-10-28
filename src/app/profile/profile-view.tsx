"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction, saveNameAction, updateNotificationsAction } from "@/app/actions/auth";
import { Sheet } from "@/components/sheet";
import { Toggle } from "@/components/toggle";
import { useAction } from "@/components/use-action";
import { Avatar, Button, Card, Divider, ErrorText, Spacer, TextLink, inputClass } from "@/components/ui";
import { AddEmailSheet } from "./add-email-sheet";

export function ProfileView({
  name,
  email,
  username,
  remindWeekly,
  notifyAdded,
  mock,
  mockCode,
}: {
  name: string;
  /** null for accounts that sign in with a username and have not added an email yet */
  email: string | null;
  username: string | null;
  remindWeekly: boolean;
  notifyAdded: boolean;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [addingEmail, setAddingEmail] = useState(false);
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
          {email ?? (username ? `@${username}` : "")}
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
        {username ? (
          <>
            <Divider />
            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <span className="text-[15px] font-medium">نام کاربری</span>
              <span dir="ltr" className="text-sm text-sub">
                {username}
              </span>
            </div>
          </>
        ) : null}
        <Divider />
        {email ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <span className="text-[15px] font-medium">ایمیل</span>
            <span dir="ltr" className="text-sm text-sub">
              {email}
            </span>
          </div>
        ) : (
          <button type="button" onClick={() => setAddingEmail(true)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start">
            <span className="text-[15px] font-medium">ایمیل</span>
            <span className="flex items-center gap-2 text-sm text-sub">
              ثبت نشده
              <span className="font-medium text-accent">افزودن</span>
            </span>
          </button>
        )}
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
      {email ? null : (
        <p className="px-1 text-xs leading-5 text-sub">این یادآوری‌ها با ایمیل میان؛ تا ایمیل اضافه نکنی چیزی برات فرستاده نمی‌شه.</p>
      )}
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

      <AddEmailSheet open={addingEmail} onClose={() => setAddingEmail(false)} mock={mock} mockCode={mockCode} />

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
