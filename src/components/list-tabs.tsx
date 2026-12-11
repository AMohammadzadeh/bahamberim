import Link from "next/link";
import type { ReactNode } from "react";
import { IconDice, IconList, IconPlus } from "./icons";
import { cx } from "./ui";

const tabClass = "flex flex-col items-center gap-0.5 px-4 text-[11px]";

/**
 * The bottom of a list screen (DESIGN.md nav.bottom): a full-width tab bar on the page colour with a hairline
 * on top, icon + label tabs, right to left: list · pick one · add. Pick-one opens its own screen and is never the
 * active tab; with no place to pick (`pickHref` null) it is disabled. No pill, no floating, no shadow. There is no
 * map tab: the map strip on the list enlarges instead.
 */
export function ListTabs({ listId, canAdd, pickHref }: { listId: string; canAdd: boolean; pickHref: string | null }) {
  const tab = (href: string, label: string, icon: ReactNode, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={cx(tabClass, active ? "text-accent" : "text-sub")}>
      {icon}
      {label}
    </Link>
  );
  const pickLabel = "یکی انتخاب کن";
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-page">
      <nav
        aria-label="لیست"
        className="flex items-start justify-around border-t-[0.67px] border-line pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {tab(`/l/${listId}`, "لیست", <IconList size={24} />, true)}
        {pickHref ? (
          tab(pickHref, pickLabel, <IconDice size={24} />, false)
        ) : (
          // Disabled: a link with no destination (an <a>, like the other tabs, so it keeps their size; a <button> takes
          // the global `font: inherit`). The label keeps its 4.5:1 grey (DESIGN.md never-list); only the die dims.
          <a role="link" aria-disabled="true" className={cx(tabClass, "text-sub")}>
            <IconDice size={24} className="text-line" />
            {pickLabel}
          </a>
        )}
        {canAdd ? tab(`/l/${listId}/add?entry=tab`, "افزودن جا", <IconPlus size={24} />, false) : null}
      </nav>
    </div>
  );
}
