import { withRequestLogging } from "@/lib/request-log";
import { after } from "next/server";
import { withNotificationWork } from "@/lib/core/notification-work";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/action-result";
import { DomainError } from "@/lib/core/errors";
import { reportUnexpected } from "@/lib/report-unexpected";
import { createMailer } from "@/lib/smtp";
import type { PushQueue } from "@/lib/core/push";
import { createPushQueue } from "@/lib/push-queue";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { getCurrentUser } from "@/lib/session";
import type { SessionUser } from "@/lib/core/auth";
import { withProductEvents } from "@/lib/product-event-request";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

// PostgreSQL refusing writes during a maintenance write fence (docs/member-wants-cutover.md): a read-only transaction,
// or the session being ended so it reconnects under the fence.
const FENCE_SQLSTATES = new Set(["25006", "57P01"]);
const MAINTENANCE = "الان نمی‌شه چیزی ذخیره کرد. چند دقیقه دیگه دوباره امتحان کن.";

/** Whether `error` (or an error it wraps, as Drizzle does) is the database refusing writes behind the fence. */
export function isWriteFence(error: unknown): boolean {
  for (let e: unknown = error, depth = 0; e && depth < 5; e = (e as { cause?: unknown }).cause, depth++) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === "string" && FENCE_SQLSTATES.has(code)) return true;
  }
  return false;
}

/** Turns expected failures into a message for the screen; unexpected ones are logged and reported. */
export async function safe<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  return withRequestLogging(async () => {
    try {
      const data = await fn();
      logger.info("action completed");
      return { ok: true, data };
    } catch (error) {
      if (error instanceof DomainError) return { ok: false, error: error.message };
      // Expected during a short, planned window: nothing was written, so say so plainly and do not report it.
      if (isWriteFence(error)) {
        logger.warn("action refused by the database write fence");
        return { ok: false, error: MAINTENANCE };
      }
      logger.error("action failed", { error });
      reportUnexpected(error);
      return { ok: false, error: "مشکلی پیش اومد. دوباره امتحان کن" };
    }
  });
}

export interface Ctx {
  db: Db;
  user: SessionUser;
  mailer: ReturnType<typeof createMailer>;
  /** phone notifications, sent after the response; none when the server has no VAPID keys */
  push?: PushQueue;
}

/** Every action authenticates itself; the client is never trusted. */
export async function withUser<T>(fn: (ctx: Ctx) => Promise<T>): Promise<ActionResult<T>> {
  return safe(async () => {
    const user = await getCurrentUser();
    if (!user) throw new DomainError("forbidden", "لطفاً دوباره وارد شو");
    const db = await getDb();
    return withNotificationWork(after, () => withProductEvents(() => fn({ db, user, mailer: createMailer(db), push: createPushQueue(db) })));
  });
}

/** The refusal for a page opened before this release. */
export const STALE_PAGE = "این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.";

/**
 * A form from a page opened before this release sends no protocol (#240 cutover): refuse it before anything is
 * read or written, so an old priority choice or an old round's visit can never be applied as a member's intent.
 */
export function requireProtocol(protocol: unknown): void {
  if (protocol !== WRITE_PROTOCOL) throw new DomainError("conflict", STALE_PAGE);
}