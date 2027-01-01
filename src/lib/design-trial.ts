import { and, eq } from "drizzle-orm";
import { designTrial } from "./db/schema";
import type { Db } from "./db/types";
import { logger } from "./logger";

export type Edition = "current" | "v1";

const eligible = (userId: string) => and(
  eq(designTrial.id, 1),
  eq(designTrial.userId, userId),
  eq(designTrial.enabled, true),
);

/** null means Current without a switch. Never infer enrollment from a URL, browser or shared list. */
export async function readEdition(db: Db, userId: string): Promise<Edition | null> {
  try {
    const [row] = await db.select({ v1: designTrial.prefersNew }).from(designTrial).where(eligible(userId));
    return row?.v1 === true ? "v1" : row?.v1 === false ? "current" : null;
  } catch {
    logger.warn("design trial unavailable");
    return null;
  }
}

export async function selectEdition(db: Db, userId: string, edition: Edition) {
  await db.update(designTrial).set({ prefersNew: edition === "v1" }).where(eligible(userId));
}
