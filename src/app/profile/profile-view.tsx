"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutAction, saveNameAction } from "@/app/actions/auth";
import { Sheet } from "@/components/sheet";
import { useAction } from "@/components/use-action";
import { IconChat, IconChevronLeft, IconLogout, IconSend } from "@/components/icons";
import { forgetDrafts } from "@/lib/place-draft";
import { TELEGRAM_CHANNEL_URL, TELEGRAM_SUPPORT_URL } from "@/lib/telegram";
import { Avatar, Button, ErrorText, cx, inputClass, settingsRow } from "@/components/ui";
import { setThemeAction } from "@/app/actions/theme";
import { THEMES, THEME_LABEL, type Theme, applyTheme } from "@/lib/theme";
import { AddEmailSheet } from "./add-email-sheet";
import { forgetThisPhone } from "./phone-notifications";
import { InstallRow } from "@/components/install-prompt";

export function ProfileView({
  name,
  email,
  username,
  notifications,
  typesHref,
  theme,
  mock,
  mockCode,
  connection,
  editionChoice,
}: {
  connection?: React.ReactNode;
  editionChoice?: React.ReactNode;
  name: string;
  /** null for accounts that sign in with a username and have not added an email yet */
  email: string | null;
  username: string | null;
  /** the «اعلان‌ها» row's value: which channels can bring news (see notification-summary.ts) */
  notifications: string;
  /** where «دسته‌بندی‌ها» leads: the only list's types, or a page to choose the list */
  typesHref: string | null;
  theme: Theme;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [addingEmail, setAddingEmail] = useState(false);
  const [draft, setDraft] = useState(name);
  const [currentTheme, setCurrentTheme] = useState(theme);

  function chooseTheme(next: Theme) {
    setCurrentTheme(next);
    applyTheme(next);
    void setThemeAction(next).then(() => router.refresh());
  }
  const save = useAction();
  const logout = useAction();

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
        <button type="button" onClick={() => setEditing(true)} className={settingsRow}>
          <span className="text-[17px]">نام نمایشی</span>
          <span className="flex items-center gap-1 text-[15px] text-sub">
            {name}
            <IconChevronLeft size={18} />
          </span>
        </button>
        {username ? (
          <div className={settingsRow}>
            <span className="text-[17px]">نام کاربری</span>
            <span dir="ltr" className="text-[15px] text-sub">
              {username}
            </span>
          </div>
        ) : null}
        {email ? (
          <div className={settingsRow}>
            <span className="text-[17px]">ایمیل</span>
            <span dir="ltr" className="truncate text-[15px] text-sub">
              {email}
            </span>
          </div>
        ) : (
          <button type="button" onClick={() => setAddingEmail(true)} className={settingsRow}>
            <span className="text-[17px]">ایمیل</span>
            <span className="flex items-center gap-2 text-[15px] text-sub">
              ثبت نشده
              <span className="text-accent">افزودن</span>
            </span>
          </button>
        )}
        {connection}
        <Link href="/profile/notifications" className={settingsRow}>
          <span className="text-[17px]">اعلان‌ها</span>
          <span className="flex items-center gap-1 text-[15px] text-sub">
            {notifications} <IconChevronLeft size={18} />
          </span>
        </Link>
        <div className={settingsRow}>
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
        {editionChoice}
        {typesHref ? (
          <Link href={typesHref} className={settingsRow}>
            <span className="text-[17px]">دسته‌بندی‌ها</span>
            <span className="flex items-center gap-1 text-[15px] text-sub">
              مدیریت <IconChevronLeft size={18} />
            </span>
          </Link>
        ) : null}
        <InstallRow rowClass={settingsRow} />
        {/* one untitled group, like Telegram's «Ask a Question · FAQ» (#193, Figma 93:144) */}
        <div className="my-6 flex flex-col">
          {[
            { href: TELEGRAM_SUPPORT_URL, label: "پیام به پشتیبانی", Icon: IconChat },
            { href: TELEGRAM_CHANNEL_URL, label: "کانال با هم بریم", Icon: IconSend },
          ].map(({ href, label, Icon }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={settingsRow}>
              <span className="flex items-center gap-3">
                <Icon size={22} className="text-sub" />
                <span className="text-[17px]">{label}</span>
              </span>
              <IconChevronLeft size={18} className="text-sub" />
            </a>
          ))}
        </div>
        <ErrorText>{logout.error}</ErrorText>
        <button
          type="button"
          className={`${settingsRow} justify-start text-danger`}
          onClick={() =>
            logout.run(
              async () => {
                // a shared phone must not keep getting this person's notifications after they leave
                await forgetThisPhone();
                // nor show the next person this one's unsaved place edits (#249 review)
                forgetDrafts(typeof window === "undefined" ? undefined : window.sessionStorage);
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
