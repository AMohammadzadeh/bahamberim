import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { loadList } from "@/lib/list-page";
import { AddHub } from "./add-hub";

export const metadata: Metadata = { title: "افزودن جای جدید" };

export default async function AddPage({ params }: PageProps<"/l/[listId]/add">) {
  const { listId } = await params;
  const { access } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  return (
    <Screen>
      <PageHeader title="افزودن جای جدید" backHref={`/l/${listId}`} />
      <AddHub listId={listId} />
    </Screen>
  );
}
