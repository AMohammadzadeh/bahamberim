import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "حساب من" };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <Screen>
      <PageHeader title="حساب من" backHref="/lists" />
      <ProfileView
        name={user.name ?? ""}
        email={user.email}
        username={user.username}
        remindWeekly={user.remindWeekly}
        notifyAdded={user.notifyAdded}
        mock={config.mailMode === "mock"}
        mockCode={config.mockCode}
      />
    </Screen>
  );
}
