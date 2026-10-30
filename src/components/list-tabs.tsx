import Link from "next/link";
import type { ReactNode } from "react";
import { IconList, IconPlus } from "./icons";
import { cx } from "./ui";

/**
 * The bottom of a list screen (DESIGN.md nav.bottom): an optional bar above (the "pick one" button), then a
 * full-width tab bar on the page colour with a hairline on top, icon + label tabs, active = accent.
 * No pill, no floating, no shadow. There is no map tab: the map strip on the list enlarges instead.
 */
export function ListTabs({ listId, canAdd, above }: { listId: string; canAdd: boolean; above?: ReactNode }) {
  const tab = (href: string, label: string, icon: ReactNode, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx("flex flex-col items-center gap-0.5 px-4 text-[11px]", active ? "text-accent" : "text-sub")}
    >
      {icon}
      {label}
    </Link>
  );
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-page">
      {above ? <div className="border-t-[0.67px] border-line px-4 py-2.5">{above}</div> : null}
      <nav
        aria-label="لیست"
        className="flex items-start justify-around border-t-[0.67px] border-line pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {tab(`/l/${listId}`, "لیست", <IconList size={24} />, true)}
        {canAdd ? tab(`/l/${listId}/add`, "افزودن جا", <IconPlus size={24} />, false) : null}
      </nav>
    </div>
  );
}
