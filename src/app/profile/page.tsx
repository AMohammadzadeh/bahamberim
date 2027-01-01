import { RecheckTrial } from "@/components/trial/recheck";
import { EditionChoice } from "./edition";
import { readEdition } from "@/lib/design-trial";
import type { Metadata } from "next";
import { LegalFooter } from "@/components/legal-footer";
import { AppTabs } from "@/components/app-tabs";
import { PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { inboxAccess } from "@/lib/core/inbox";
import { boxApiSettings } from "@/lib/instagram-import";
import { PairInstagram } from "./pair-instagram";
import { listsForUser } from "@/lib/core/lists";
import { hasPushSubscription } from "@/lib/core/push";
import { getDb } from "@/lib/db";
import { cookies } from "next/headers";
import { pushPublicKey } from "@/lib/push-sender";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { requireUser } from "@/lib/session";
import { notificationSummary } from "./notification-summary";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "حساب من" };

export default async function ProfilePage() {
  const user = await requireUser();
  const db = await getDb();
  const edition = await readEdition(db, user.id);
  const pilot = await inboxAccess(db, user.id);
  const lists = await listsForUser(db, user.id);
  const phoneReady = pushPublicKey() !== null && (await hasPushSubscription(db, user.id));
  return (
    <Screen className="gap-2 pb-0">
      {edition && <RecheckTrial />}
      <PageHeader title="حساب من" />
      <ProfileView
        editionChoice={edition && <EditionChoice edition={edition} />}
        connection={pilot && (pilot.linked || boxApiSettings()) ? <PairInstagram linked={pilot.linked} /> : null}
        name={user.name ?? ""}
        email={user.email}
        username={user.username}
        notifications={notificationSummary({ ...user, phoneReady })}
        typesHref={lists.length === 0 ? null : lists.length === 1 ? `/l/${lists[0].id}/types` : "/profile/types"}
        theme={parseTheme((await cookies()).get(THEME_COOKIE)?.value)}
        mock={config.mailMode === "mock"}
        mockCode={config.mockCode}
      />
      <LegalFooter support={false} />
      <AppTabs trial={edition === "v1"} inbox={!!pilot} active="profile" />
    </Screen>
  );
}
