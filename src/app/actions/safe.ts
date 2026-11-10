import { withRequestLogging } from "@/lib/request-log";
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

/** Turns expected failures into a message for the screen; unexpected ones are logged and reported. */
export async function safe<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  return withRequestLogging(async () => {
    try {
      const data = await fn();
      logger.info("action completed");
      return { ok: true, data };
    } catch (error) {
      if (error instanceof DomainError) return { ok: false, error: error.message };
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
    return withProductEvents(() => fn({ db, user, mailer: createMailer(db), push: createPushQueue(db) }));
  });
}

/**
 * A form from a page opened before this release sends no protocol (#240 cutover): refuse it before anything is
 * read or written, so an old priority choice or an old round's visit can never be applied as a member's intent.
 */
export function requireProtocol(protocol: unknown): void {
  if (protocol !== WRITE_PROTOCOL) throw new DomainError("conflict", "این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.");
}