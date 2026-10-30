import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { listMembers } from "@/lib/core/lists";
import { listRestorablePlaces } from "@/lib/core/places";
import { loadList } from "@/lib/list-page";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "تنظیمات لیست" };

export default async function SettingsPage({ params }: PageProps<"/l/[listId]/settings">) {
  const { listId } = await params;
  const { user, db, access } = await loadList(listId);
  const [members, restorable] = await Promise.all([listMembers(db, user.id, listId), listRestorablePlaces(db, user.id, listId)]);
  const isCreator = access.role === "creator";

  return (
    <Screen className="gap-0">
      <PageHeader title="تنظیمات لیست" backHref={`/l/${listId}`} />
      <SettingsView
        listId={listId}
        listName={access.list.name}
        isCreator={isCreator}
        meId={user.id}
        permissions={access.list.permissions}
        canInvite={access.list.permissions.invite === "all" || isCreator}
        members={members.map((m) => ({ userId: m.userId, name: m.name, role: m.role }))}
        restorable={restorable.map((p) => ({ id: p.id, name: p.name }))}
      />
    </Screen>
  );
}
