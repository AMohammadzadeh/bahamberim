import { sql } from "drizzle-orm";
import { config } from "../config";
import { authThrottles } from "../db/schema";
import type { Db } from "../db/types";

const minutes = (n: number) => n * 60_000;

/**
 * Counts one attempt for the key in a fixed window and says whether it is still allowed.
 * One atomic statement, so parallel requests cannot slip past the limit.
 */
export async function takeAttempt(db: Db, key: string, limit: number, now = new Date()): Promise<boolean> {
  const edge = new Date(now.getTime() - minutes(config.passwordAttemptWindowMinutes)).toISOString();
  const at = now.toISOString();
  const expired = sql`${authThrottles.windowStart} <= ${edge}::timestamptz`;
  const [row] = await db
    .insert(authThrottles)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: authThrottles.key,
      set: {
        count: sql`case when ${expired} then 1 else ${authThrottles.count} + 1 end`,
        windowStart: sql`case when ${expired} then ${at}::timestamptz else ${authThrottles.windowStart} end`,
      },
    })
    .returning({ count: authThrottles.count });
  return row.count <= limit;
}
