import type { Metadata } from "next";
import { LegalFooter } from "@/components/legal-footer";
import { AppTabs } from "@/components/app-tabs";
import { PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { listsForUser } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { cookies } from "next/headers";
import { pushPublicKey } from "@/lib/push-sender";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { requireUser } from "@/lib/session";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "حساب من" };

export default async function ProfilePage() {
  const user = await requireUser();
  const lists = await listsForUser(await getDb(), user.id);
  return (
    <Screen className="gap-2 pb-0">
      <PageHeader title="حساب من" />
      <ProfileView
        name={user.name ?? ""}
        email={user.email}
        username={user.username}
        remindWeekly={user.remindWeekly}
        notifyAdded={user.notifyAdded}
        notifyRemoved={user.notifyRemoved}
        notifyStatus={user.notifyStatus}
        typesHref={lists.length === 0 ? null : lists.length === 1 ? `/l/${lists[0].id}/types` : "/profile/types"}
        pushPublicKey={pushPublicKey()}
        theme={parseTheme((await cookies()).get(THEME_COOKIE)?.value)}
        mock={config.mailMode === "mock"}
        mockCode={config.mockCode}
      />
      <LegalFooter />
      <AppTabs active="profile" />
    </Screen>
  );
}
