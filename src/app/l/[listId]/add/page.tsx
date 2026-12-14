import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { can } from "@/lib/core/lists";
import { pilotConfigured } from "@/lib/core/inbox";
import { importsEnabled } from "@/lib/instagram-import";
import { loadList } from "@/lib/list-page";
import { AddHub } from "./add-hub";

export const metadata: Metadata = { title: "افزودن جا" };

export default async function AddPage({ params }: PageProps<"/l/[listId]/add">) {
  const { listId } = await params;
  const { access, db } = await loadList(listId);
  if (!can(access, "add")) redirect(`/l/${listId}`);
  return (
    <Screen>
      <PageHeader title="افزودن جا" backHref={`/l/${listId}`} />
      <AddHub listId={listId} instagram={importsEnabled() && !(await pilotConfigured(db))} />
    </Screen>
  );
}
