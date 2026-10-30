import Link from "next/link";
import type { ReactNode } from "react";
import { IconList, IconUser } from "./icons";
import { cx } from "./ui";

/** The top-level tab bar (My lists · Account), same look as the list screen's bar (DESIGN.md nav.bottom). */
export function AppTabs({ active }: { active: "lists" | "profile" }) {
  const tab = (href: string, label: string, icon: ReactNode, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 px-4 text-[11px]", on ? "text-accent" : "text-sub")}>
      {icon}
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="بخش‌ها"
      className="sticky bottom-0 z-10 -mx-4 mt-auto flex items-start justify-around border-t-[0.67px] border-line bg-page pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      {tab("/lists", "لیست‌ها", <IconList size={24} />, active === "lists")}
      {tab("/profile", "حساب", <IconUser size={24} />, active === "profile")}
    </nav>
  );
}
