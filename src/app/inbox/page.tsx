import { previewsEnabled, scheduleImports } from "@/lib/instagram-jobs";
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
  const [rows, targets] = await Promise.all([readInbox(db, user.id), destinations(db, user.id)]);
  const waiting =
    access.linked && previewsEnabled() && boxApiSettings()
      ? rows.slice(0, 3).filter((row) => row.url && row.needsPreview)
      : [];
  if (waiting.length)
    scheduleImports(
      db,
      waiting.map(({ id, url, query }) => ({ id, url, query, owner: user.id })),
    );
  const pending = waiting.length > 0 || rows.some((row) => row.pending);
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
        pending={pending}
        available={!!boxApiSettings()}
        linked={access.linked}
        items={items}
        targets={targets}
      />
    </Screen>
  );
}
