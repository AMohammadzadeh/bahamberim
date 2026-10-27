import Link from "next/link";
import { withQuery } from "@/lib/filter-params";
import { IconPlus } from "./icons";
import { cx } from "./ui";

/**
 * The bottom bar: a switch between the list and the map of the same places, and the
 * round "add a place" button.
 */
export function ListTabs({
  listId,
  active,
  query,
  canAdd,
}: {
  listId: string;
  active: "list" | "map";
  query: Record<string, string>;
  canAdd: boolean;
}) {
  const tab = (id: "list" | "map", label: string) => (
    <Link
      href={withQuery(`/l/${listId}`, { ...query, tab: id === "map" ? "map" : undefined })}
      replace
      aria-current={active === id ? "page" : undefined}
      className={cx(
        "flex-1 rounded-full py-3.5 text-center text-base font-medium transition-colors",
        active === id ? "bg-ink text-white" : "text-chip-ink",
      )}
    >
      {label}
    </Link>
  );
  return (
    <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 mt-auto flex items-center gap-3 pt-2">
      <nav aria-label="نمایش" className="flex flex-1 rounded-full bg-chip p-1.5 shadow-card">
        {tab("list", "لیست")}
        {tab("map", "نقشه")}
      </nav>
      {canAdd ? (
        <Link
          href={`/l/${listId}/add`}
          aria-label="افزودن جای جدید"
          className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent text-white shadow-card active:bg-accent-press"
        >
          <IconPlus size={26} strokeWidth={2.4} />
        </Link>
      ) : null}
    </div>
  );
}
