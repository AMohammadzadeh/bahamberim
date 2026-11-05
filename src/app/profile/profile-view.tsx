"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction, saveNameAction, updateNotificationsAction } from "@/app/actions/auth";
import { Sheet } from "@/components/sheet";
import { Toggle } from "@/components/toggle";
import { useAction } from "@/components/use-action";
import { IconChevronLeft, IconLogout } from "@/components/icons";
import { Avatar, Button, ErrorText, cx, inputClass } from "@/components/ui";
import { setThemeAction } from "@/app/actions/theme";
import { THEMES, THEME_LABEL, type Theme, applyTheme } from "@/lib/theme";
import { AddEmailSheet } from "./add-email-sheet";
import { PhoneNotifications, forgetThisPhone } from "./phone-notifications";
import { InstallRow } from "@/components/install-prompt";

// Emails about other members' changes to shared lists (one switch per kind; the person who acted gets none).
const NOTIFY = [
  { key: "notifyAdded", label: "جای جدید" },
  { key: "notifyRemoved", label: "حذف جا" },
  { key: "notifyStatus", label: "«رفتیم» یا برگشت به نرفته‌ها" },
] as const;

export function ProfileView({
  name,
  email,
  username,
  remindWeekly,
  notifyAdded,
  notifyRemoved,
  notifyStatus,
  typesHref,
  pushPublicKey,
  theme,
  mock,
  mockCode,
}: {
  name: string;
  /** null for accounts that sign in with a username and have not added an email yet */
  email: string | null;
  username: string | null;
  remindWeekly: boolean;
  notifyAdded: boolean;
  notifyRemoved: boolean;
  notifyStatus: boolean;
  /** where «نوع جاها» leads: the only list's types, or a page to choose the list */
  typesHref: string | null;
  /** null when the server has no phone-notification keys */
  pushPublicKey: string | null;
  theme: Theme;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [addingEmail, setAddingEmail] = useState(false);
  const [draft, setDraft] = useState(name);
  const [switches, setSwitches] = useState({ remindWeekly, notifyAdded, notifyRemoved, notifyStatus });
  const [currentTheme, setCurrentTheme] = useState(theme);

  function chooseTheme(next: Theme) {
    setCurrentTheme(next);
    applyTheme(next);
    void setThemeAction(next).then(() => router.refresh());
  }
  const save = useAction();
  const toggles = useAction();
  const logout = useAction();

  function setSwitch(key: keyof typeof switches, value: boolean) {
    const previous = switches;
    setSwitches({ ...switches, [key]: value });
    toggles.run(
      () => updateNotificationsAction({ [key]: value }),
      () => router.refresh(),
      () => setSwitches(previous), // put the switch back when saving failed
    );
  }

  // a Telegram settings row: content, then a hairline that runs to the screen edge
  const row = "flex min-h-[52px] w-full items-center justify-between gap-3 border-b-[0.67px] border-line py-2.5 text-start";
  return (
    <>
      <div className="flex items-center gap-3 border-b-[0.67px] border-line py-3">
        <Avatar name={name} size={60} />
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold">{name}</p>
          <p dir="ltr" className="truncate text-end text-[15px] text-sub">
            {email ?? (username ? `@${username}` : "")}
          </p>
        </div>
      </div>

      <div className="flex flex-col">
        <button type="button" onClick={() => setEditing(true)} className={row}>
          <span className="text-[17px]">نام نمایشی</span>
          <span className="flex items-center gap-1 text-[15px] text-sub">
            {name}
            <IconChevronLeft size={18} />
          </span>
        </button>
        {username ? (
          <div className={row}>
            <span className="text-[17px]">نام کاربری</span>
            <span dir="ltr" className="text-[15px] text-sub">
              {username}
            </span>
          </div>
        ) : null}
        {email ? (
          <div className={row}>
            <span className="text-[17px]">ایمیل</span>
            <span dir="ltr" className="truncate text-[15px] text-sub">
              {email}
            </span>
          </div>
        ) : (
          <button type="button" onClick={() => setAddingEmail(true)} className={row}>
            <span className="text-[17px]">ایمیل</span>
            <span className="flex items-center gap-2 text-[15px] text-sub">
              ثبت نشده
              <span className="text-accent">افزودن</span>
            </span>
          </button>
        )}
        <div className={row}>
          <span>
            <span className="block text-[17px]">یادآوری آخر هفته</span>
            <span className="block text-[13px] text-sub">هفته‌ای یک ایمیل یادآوری</span>
          </span>
          <Toggle label="یادآوری آخر هفته" checked={switches.remindWeekly} onChange={(v) => setSwitch("remindWeekly", v)} />
        </div>
        <div className={row}>
          <span className="text-[17px]">حالت نمایش</span>
          {/* segmented control like the place form's priority picker; selected = DESIGN.md color.selected */}
          <div className="flex gap-1 rounded-[10px] bg-fill p-1" role="radiogroup" aria-label="حالت نمایش">
            {THEMES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={currentTheme === t}
                onClick={() => chooseTheme(t)}
                className={cx("rounded-[8px] px-3 py-1.5 text-[15px] transition-colors", currentTheme === t ? "bg-accent text-on-accent" : "text-ink")}
              >
                {THEME_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        {typesHref ? (
          <Link href={typesHref} className={row}>
            <span className="text-[17px]">نوع جاها</span>
            <span className="flex items-center gap-1 text-[15px] text-sub">
              مدیریت <IconChevronLeft size={18} />
            </span>
          </Link>
        ) : null}
        <InstallRow rowClass={row} />
        <PhoneNotifications rowClass={row} publicKey={pushPublicKey} />

        <h2 className="pt-5 pb-1 text-[13px] text-sub">وقتی یکی دیگه توی لیست‌هات کاری کرد، ایمیل بگیرم برای:</h2>
        {NOTIFY.map((n) => (
          <div key={n.key} className={row}>
            <span className="text-[17px]">{n.label}</span>
            <Toggle label={`ایمیل برای ${n.label}`} checked={switches[n.key]} onChange={(v) => setSwitch(n.key, v)} />
          </div>
        ))}
        {email ? null : (
          <p className="pt-2 text-[13px] leading-5 text-sub">این‌ها با ایمیل میان؛ تا ایمیل اضافه نکنی چیزی برات فرستاده نمی‌شه.</p>
        )}
        <ErrorText>{toggles.error}</ErrorText>
        <ErrorText>{logout.error}</ErrorText>
        <button
          type="button"
          className={`${row} justify-start text-danger`}
          onClick={() =>
            logout.run(
              async () => {
                // a shared phone must not keep getting this person's notifications after they leave
                await forgetThisPhone();
                return logoutAction();
              },
              () => {
                router.replace("/");
                router.refresh();
              },
            )
          }
        >
          <IconLogout size={22} />
          <span className="text-[17px]">خروج از حساب</span>
        </button>
      </div>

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
