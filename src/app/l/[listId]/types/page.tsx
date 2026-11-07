import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { listTypesFor } from "@/lib/core/types";
import { loadList } from "@/lib/list-page";
import { TypesView } from "./types-view";

export const metadata: Metadata = { title: "دسته‌بندی‌ها" };

export default async function TypesPage({ params }: PageProps<"/l/[listId]/types">) {
  const { listId } = await params;
  const { user, db, access } = await loadList(listId);
  const types = await listTypesFor(db, user.id, listId);
  return (
    <Screen>
      <PageHeader title="دسته‌بندی‌ها" backHref={`/l/${listId}/settings`} />
      <p className="px-1 text-[13px] text-sub">برای هر لیست می‌تونی دسته‌بندی‌های خودت رو داشته باشی.</p>
      <TypesView listId={listId} canEdit={can(access, "edit")} types={types.map((t) => ({ id: t.id, name: t.name, icon: t.icon, count: t.placeCount }))} />
    </Screen>
  );
}
