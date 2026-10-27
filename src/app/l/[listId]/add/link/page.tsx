import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { loadList } from "@/lib/list-page";
import { LinkAdder } from "./link-adder";

export const metadata: Metadata = { title: "لینک نقشه" };

export default async function AddByLinkPage({ params }: PageProps<"/l/[listId]/add/link">) {
  const { listId } = await params;
  const { access } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  return (
    <Screen>
      <PageHeader title="لینک نقشه" backHref={`/l/${listId}/add`} />
      <LinkAdder listId={listId} />
    </Screen>
  );
}
