import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { config } from "../config";
import { lists, memberships, places, users } from "../db/schema";
import type { Db } from "../db/types";
import type { Mailer } from "./mailer";
import { PRIORITY_WEIGHT } from "./places";
import { unsubscribeUrl } from "./unsubscribe";
import { renderWeeklyEmail } from "./activity-email";

const MAX_SUGGESTIONS = 3;

/**
 * Emails each person who has the weekly reminder on (and has not had one for a week) a few
 * places still to do, to answer "where should we go this weekend?". People with nothing to
 * suggest get no email. Returns how many emails went out. Delivery failures leave the recipient
 * due and are reported after attempting every eligible member; failed batches must not heartbeat.
 */
export async function sendWeeklyReminders(
  db: Db,
  mailer: Mailer,
  now = new Date(),
  appUrl: string = config.appUrl,
): Promise<number> {
  const cutoff = new Date(now.getTime() - config.reminderIntervalDays * 86_400_000 + 3_600_000);
  const candidates = await db
    .select()
    .from(users)
    .where(and(eq(users.remindWeekly, true), isNotNull(users.email)));

  let sent = 0;
  let failed = 0;
  for (const user of candidates) {
    if (!user.email) continue;
    if (user.lastReminderAt && user.lastReminderAt.getTime() > cutoff.getTime()) continue;

    const memberLists = await db
      .select({ id: lists.id, name: lists.name })
      .from(memberships)
      .innerJoin(lists, eq(lists.id, memberships.listId))
      .where(and(eq(memberships.userId, user.id), isNull(lists.deletedAt)));
    if (memberLists.length === 0) continue;

    const todo = await db
      .select({ name: places.name, priority: places.priority, listId: places.listId })
      .from(places)
      .where(
        and(
          inArray(
            places.listId,
            memberLists.map((l) => l.id),
          ),
          eq(places.status, "todo"),
          isNull(places.deletedAt),
        ),
      )
      .orderBy(desc(places.createdAt));
    if (todo.length === 0) continue;

    const top = [...todo]
      .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority])
      .slice(0, MAX_SUGGESTIONS);
    const content = renderWeeklyEmail({
      appUrl,
      unsubscribeUrl: unsubscribeUrl(appUrl, user.id, "reminder"),
      places: top.map((p) => ({
        name: p.name,
        listId: p.listId,
        listName: memberLists.find((l) => l.id === p.listId)?.name ?? "",
      })),
    });
    try {
      await mailer.send({ to: user.email, kind: "weekly_reminder", ...content });
    } catch {
      // A rejected recipient must not prevent attempts for the remaining members.
      // Raw mail errors can contain addresses or private provider details.
      failed += 1;
      continue;
    }
    await db.update(users).set({ lastReminderAt: now }).where(eq(users.id, user.id));
    sent += 1;
  }
  // Preserve a failed job/no heartbeat after partial delivery, with safe recovery counts.
  if (failed > 0) throw new Error(`Weekly reminder batch incomplete: sent=${sent} failed=${failed}`);
  return sent;
}
