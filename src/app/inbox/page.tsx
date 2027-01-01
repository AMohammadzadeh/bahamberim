import { readEdition } from "@/lib/design-trial";
import { trialEnabled } from "@/lib/instagram-jobs";
import { notFound } from "next/navigation";
import { Screen } from "@/components/ui";
import { getDb } from "@/lib/db";
import { boxApiSettings } from "@/lib/instagram-import";
import { inboxAccess, readInbox } from "@/lib/core/inbox";
import { destinations } from "@/lib/core/transfer";
import { formatDayRelative, todayInTehran } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { Inbox } from "./inbox";

export default async function InboxPage() {
  const user = await requireUser();
  const db = await getDb();
  const access = await inboxAccess(db, user.id);
  if (!access) notFound();
  const [rows, targets] = await Promise.all([readInbox(db, user.id, access.linked && trialEnabled()), destinations(db, user.id)]);
  const pending = rows.some((row) => row.pending);
  const items = rows.map(({ id, url, query, venue, cover, createdAt }) => ({
    id,
    url,
    query,
    venue,
    cover,
    day: formatDayRelative(todayInTehran(createdAt)),
  }));
  return (
    <Screen className="gap-0 pb-0">
      <Inbox
        trial={(await readEdition(db, user.id)) === "v1"}
        pending={pending}
        available={!!boxApiSettings()}
        linked={access.linked}
        items={items}
        targets={targets}
      />
    </Screen>
  );
}
