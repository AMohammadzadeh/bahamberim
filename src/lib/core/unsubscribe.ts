import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { users } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";

export type UnsubscribeKind = "reminder" | "added" | "removed" | "status";

// The switch on the person's account that each kind of link turns off.
const SWITCH = {
  reminder: "remindWeekly",
  added: "notifyAdded",
  removed: "notifyRemoved",
  status: "notifyStatus",
} as const satisfies Record<UnsubscribeKind, keyof typeof users.$inferInsert>;

const isKind = (kind: string): kind is UnsubscribeKind => Object.hasOwn(SWITCH, kind);

// Signs unsubscribe links so nobody can forge one. A production server must set AUTH_SECRET
// (a long random string); the built-in value exists only for development and tests.
function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set in production");
  return "dev-only-secret-change-me";
}

function sign(userId: string, kind: UnsubscribeKind): string {
  return createHmac("sha256", secret()).update(`${userId}:${kind}`).digest("base64url");
}

export function unsubscribeUrl(appUrl: string, userId: string, kind: UnsubscribeKind): string {
  const params = new URLSearchParams({ u: userId, kind, k: sign(userId, kind) });
  return `${appUrl.replace(/\/$/, "")}/unsubscribe?${params}`;
}

/** Turns the email switch off for the person the link was made for. */
export async function unsubscribe(
  db: Db,
  userId: string,
  kind: string,
  key: string,
): Promise<void> {
  if (!isKind(kind)) throw new DomainError("invalid", "لینک درست نیست");
  const expected = Buffer.from(sign(userId, kind));
  const given = Buffer.from(key);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new DomainError("invalid", "لینک درست نیست");
  }
  await db
    .update(users)
    .set({ [SWITCH[kind]]: false })
    .where(eq(users.id, userId));
}
