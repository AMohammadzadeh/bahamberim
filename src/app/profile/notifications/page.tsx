import type { Metadata } from "next";
import { PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { pushPublicKey } from "@/lib/push-sender";
import { requireUser } from "@/lib/session";
import { NotificationsView } from "./notifications-view";

export const metadata: Metadata = { title: "اعلان‌ها" };

/** What the person hears about, per channel: phone (this phone) and email. Opened from the profile. */
export default async function NotificationsPage() {
  const user = await requireUser();
  return (
    <Screen className="gap-0">
      <PageHeader title="اعلان‌ها" backHref="/profile" />
      <NotificationsView
        email={user.email}
        switches={{
          pushAdded: user.pushAdded,
          pushRemoved: user.pushRemoved,
          pushStatus: user.pushStatus,
          notifyAdded: user.notifyAdded,
          notifyRemoved: user.notifyRemoved,
          notifyStatus: user.notifyStatus,
          remindWeekly: user.remindWeekly,
        }}
        pushPublicKey={pushPublicKey()}
        mock={config.mailMode === "mock"}
        mockCode={config.mockCode}
      />
    </Screen>
  );
}
