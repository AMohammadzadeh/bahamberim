import { logger } from "./logger";
import { after } from "next/server";
import type { Db } from "./db/types";
import { type PushQueue, sendPushToUser } from "./core/push";
import { createPushSender, pushConfigured } from "./push-sender";

/**
 * The push queue for a request: each notification is sent after the response with `after()`, so a
 * slow or blocked push service (Google's, from Iran) never slows down the change that caused it.
 * None without VAPID keys. Each send logs only the push service and its status, which is what the
 * real-phone test reads from the server log (docs/phone-notifications.md).
 */
export function createPushQueue(db: Db): PushQueue | undefined {
  if (!pushConfigured()) return undefined;
  const sender = createPushSender();
  return {
    toUser(userId, message) {
      after(async () => {
        try {
          const results = await sendPushToUser(db, sender, userId, message);
          // most members have no phone subscribed; only real sends are worth a log line
          if (results.length) await logger.info("push delivery", { services: results });
        } catch (error) {
          // the change is saved and the response is gone; only the log can know
          await logger.error("push failed", { error: error instanceof Error ? error.name : "unknown" });
        }
      });
    },
  };
}
