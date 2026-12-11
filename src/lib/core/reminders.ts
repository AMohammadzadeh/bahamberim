import { and, desc, eq, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { config } from "../config";
import { lists, memberships, places, users } from "../db/schema";
import type { Db } from "../db/types";
import type { Mailer } from "./mailer";
import { orderByRank, wantRanks } from "./wants";
import { unsubscribeUrl } from "./unsubscribe";
import { renderWeeklyEmail } from "./activity-email";
import { DomainError } from "./errors";
import { logger } from "../logger";

const MAX_SUGGESTIONS = 3;

/**
 * Emails each person who has the weekly reminder on (and has not had one for a week) a few
 * places still to do, to answer "where should we go this weekend?", ranked by what the members said «بریم» to,
 * across all their lists at once (#240 ruling: everyone first, then weight, then newest; newest first while wants
 * are inactive). The email names places and lists only, never who wanted them. People with nothing to
 * suggest get no email. Returns sanitized delivery counts after attempting every eligible member.
 * Local budget refusals leave the recipient due; ambiguous delivery failures retain the weekly
 * claim to avoid immediate duplicate delivery. Infrastructure failures abort the run.
 */
export async function sendWeeklyReminders(
  db: Db,
  mailer: Mailer,
  now = new Date(),
  appUrl: string = config.appUrl,
): Promise<{ sent: number; failed: number }> {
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
      .select({ id: places.id, name: places.name, listId: places.listId, createdAt: places.createdAt })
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

    const top = orderByRank(todo, await wantRanks(db, memberLists.map((l) => l.id))).slice(0, MAX_SUGGESTIONS);
    const content = renderWeeklyEmail({
      appUrl,
      unsubscribeUrl: unsubscribeUrl(appUrl, user.id, "reminder"),
      places: top.map((p) => ({
        name: p.name,
        listId: p.listId,
        listName: memberLists.find((l) => l.id === p.listId)?.name ?? "",
      })),
    });
    // Commit the weekly claim before crossing SMTP's non-transactional boundary.
    // A crashed/ambiguous attempt stays claimed until normal weekly eligibility.
    const claimed = await db.update(users).set({ lastReminderAt: now }).where(and(
      eq(users.id, user.id), eq(users.remindWeekly, true), eq(users.email, user.email),
      or(isNull(users.lastReminderAt), lte(users.lastReminderAt, cutoff)),
    )).returning({ id: users.id });
    if (claimed.length === 0) continue;
    try {
      await mailer.send({ to: user.email, kind: "weekly_reminder", ...content });
    } catch (error) {
      // A rejected recipient must not prevent attempts for the remaining members.
      // Raw mail errors can contain addresses or private provider details.
      // Only the local budget refusal proves SMTP was never attempted. Other failures
      // may follow acceptance: keep the weekly claim rather than duplicate delivery.
      if (error instanceof DomainError && error.code === "rate_limited") await db.update(users).set({ lastReminderAt: user.lastReminderAt }).where(and(
        eq(users.id, user.id), eq(users.lastReminderAt, now),
      ));
      logger.error("weekly reminder delivery failed", { reason: error instanceof DomainError ? error.code : "unexpected" });
      failed += 1;
      continue;
    }
    sent += 1;
  }
  return { sent, failed };
}
