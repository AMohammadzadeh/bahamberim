import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PinScreen } from "@/components/pin-screen";
import { can } from "@/lib/core/lists";
import { loadList } from "@/lib/list-page";

export const metadata: Metadata = { title: "پین روی نقشه" };

export default async function AddByPinPage({ params }: PageProps<"/l/[listId]/add/pin">) {
  const { listId } = await params;
  const { access } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  return <PinScreen mode="add" listId={listId} backHref={`/l/${listId}/add`} initial={null} />;
}
