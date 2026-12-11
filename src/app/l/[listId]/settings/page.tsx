import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { listHeadingsForUser, listMembers } from "@/lib/core/lists";
import { listRestorablePlaces } from "@/lib/core/places";
import { loadList } from "@/lib/list-page";
import { listScale } from "@/lib/type-colors";
import { ListNames } from "./list-names";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "تنظیمات لیست" };

export default async function SettingsPage({ params }: PageProps<"/l/[listId]/settings">) {
  const { listId } = await params;
  const { user, db, access } = await loadList(listId);
  const [members, restorable, headings] = await Promise.all([
    listMembers(db, user.id, listId),
    listRestorablePlaces(db, user.id, listId),
    listHeadingsForUser(db, user.id),
  ]);
  const otherName = members.length === 2 ? members.find((m) => m.userId !== user.id)?.name : null;
  const isCreator = access.role === "creator";

  return (
    <Screen className="gap-0">
      <PageHeader title="تنظیمات لیست" backHref={`/l/${listId}`} />
      <ListNames
        listId={listId}
        sharedName={access.list.name}
        suggestion={otherName ? `با ${otherName}` : null}
        personalName={access.personalName}
        scale={listScale(Math.max(0, headings.findIndex((l) => l.id === listId)))}
        isCreator={isCreator}
      />
      <SettingsView
        listId={listId}
        listName={isCreator ? access.list.name : access.personalName ?? access.list.name}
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
