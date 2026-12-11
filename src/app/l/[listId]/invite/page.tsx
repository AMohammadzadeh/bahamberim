import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { ensureInvite, getActiveInvite } from "@/lib/core/invites";
import { can } from "@/lib/core/lists";
import { config } from "@/lib/config";
import { daysUntil } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { withProductEvents } from "@/lib/product-event-request";
import { InviteView } from "./invite-view";

export const metadata: Metadata = { title: "دعوت هم‌سفر" };

export default async function InvitePage({ params, searchParams }: PageProps<"/l/[listId]/invite">) {
  const { listId } = await params;
  const sp = await searchParams;
  const cancelled = sp.cancelled === "1";
  // Back returns to where the person came from: the list's share icon, or settings otherwise.
  const fromList = sp.from === "list" || sp.from === "seat";
  const source = sp.from === "seat" ? "empty_seat" : sp.from === "list" ? "list_header" : sp.from === "settings" ? "settings" : "other";
  const { user, db, access } = await loadList(listId);
  if (!can(access, "invite")) redirect(`/l/${listId}/settings`);
  // The first visit makes a link right away; after the person cancels it on purpose, it stays cancelled.
  let invite = await getActiveInvite(db, user.id, listId);
  if (!invite && !cancelled) invite = await withProductEvents(() => ensureInvite(db, user.id, listId));
  const daysLeft = invite ? Math.max(1, daysUntil(invite.expiresAt)) : 0;

  return (
    <Screen>
      <PageHeader title="دعوت به لیست" backHref={fromList ? `/l/${listId}` : `/l/${listId}/settings`} />
      <InviteView tracking={config.productEvents ? { userId: user.id, inviteId: invite?.id, source } : null} listId={listId} listName={access.list.name} token={invite?.token ?? null} daysLeft={daysLeft} fromList={fromList} />
    </Screen>
  );
}
