import Link from "next/link";
import type { ReactNode } from "react";
import { IconList, IconUser, IconInbox } from "./icons";
import { cx } from "./ui";

/**
 * The top-level tab bar (My lists · Account), same look as the list screen's bar (DESIGN.md nav.bottom).
 * `above` sits on top of the bar and sticks with it (the install strip on My lists).
 */
export function AppTabs({ trial, active, above, inbox }: { trial?: boolean; active: "lists" | "profile" | "inbox"; inbox?: boolean; above?: ReactNode }) {
  const tab = (href: string, label: string, icon: ReactNode, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 px-4", trial ? "min-h-11 text-[0.8125rem]" : "text-[11px]", on ? "text-accent" : "text-sub")}>
      {icon}
      {label}
    </Link>
  );
  const inboxTab = inbox && tab("/inbox", "ورودی", <IconInbox size={24} />, active === "inbox");
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto">
      {above}
      <nav
        aria-label="بخش‌ها"
        className="flex items-start justify-around border-t-[0.67px] border-line bg-page pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {trial && inboxTab}
        {tab("/lists", "لیست‌ها", <IconList size={24} />, active === "lists")}
        {!trial && inboxTab}
        {tab("/profile", "حساب", <IconUser size={24} />, active === "profile")}
      </nav>
    </div>
  );
}
