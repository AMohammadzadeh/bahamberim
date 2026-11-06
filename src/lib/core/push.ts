import { logger } from "../logger";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { pushSubscriptions } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";

/**
 * Phone notifications (Web Push). Each phone or browser that allows notifications gives us a
 * subscription: the address of its push service (Google's for Chrome on Android, Apple's for an
 * installed iPhone app, Mozilla's for Firefox) and the keys to encrypt messages for it.
 *
 * Status (2026-11-03): sent for the same list events as the emails (notify.ts). Delivery to phones in
 * Iran is still being proven on real devices (Google's push service was cut off for Iranian users in
 * 2022). See docs/phone-notifications.md.
 */

/**
 * Takes a notification for one person and sends it later, after the response, so a slow or
 * unreachable push service never holds up the change that caused it. Never throws.
 */
export interface PushQueue {
  toUser(userId: string, message: PushMessage): void;
}

export interface PushMessage {
  title: string;
  body: string;
  /** the page to open when the notification is tapped */
  url: string;
}

/** Sends one message to one subscription; resolves with the push service's HTTP status. */
export interface PushSender {
  send(subscription: StoredSubscription, message: PushMessage): Promise<{ statusCode: number }>;
}

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

// Only the browsers' own push services. Anything else would let a signed-in person make our server send
// requests to an address of their choice (server-side request forgery).
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export function isPushServiceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port && PUSH_HOSTS.some((r) => r.test(host));
  } catch {
    return false;
  }
}

const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushServiceUrl),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export type SubscriptionInput = z.input<typeof subscriptionSchema>;

/** Remembers this phone for the person. A phone that changes hands moves to its new owner. */
export async function savePushSubscription(db: Db, userId: string, input: SubscriptionInput): Promise<void> {
  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) throw new DomainError("invalid", "اشتراک اعلان درست نیست");
  const { endpoint, keys } = parsed.data;
  await db
    .insert(pushSubscriptions)
    .values({ endpoint, userId, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, p256dh: keys.p256dh, auth: keys.auth } });
}

/** Whether the person turned on phone notifications on at least one phone. */
export async function hasPushSubscription(db: Db, userId: string): Promise<boolean> {
  const [row] = await db.select({ endpoint: pushSubscriptions.endpoint }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).limit(1);
  return Boolean(row);
}

export async function removePushSubscription(db: Db, userId: string, endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

export interface PushResult {
  /** the push service that took the message, e.g. fcm.googleapis.com (Google) or web.push.apple.com */
  service: string;
  ok: boolean;
  statusCode: number | null;
}

/**
 * Sends a message to every phone of the person and reports what each push service answered.
 * "ok" means the push service accepted it, not that the phone showed it: only the person can see that.
 * Subscriptions the service says are gone (404, 410) are deleted.
 */
export async function sendPushToUser(db: Db, sender: PushSender, userId: string, message: PushMessage): Promise<PushResult[]> {
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  const results: PushResult[] = [];
  for (const sub of subs) {
    // rows saved before the host check, or edited by hand, are skipped rather than contacted
    if (!isPushServiceUrl(sub.endpoint)) continue;
    const service = new URL(sub.endpoint).hostname;
    try {
      const { statusCode } = await sender.send(sub, message);
      results.push({ service, ok: statusCode >= 200 && statusCode < 300, statusCode });
    } catch (error) {
      const statusCode = error !== null && typeof error === "object" && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : null;
      if (statusCode === 404 || statusCode === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, sub.endpoint));
      // A service reply can echo subscription credentials. Keep only its status and error type.
      await logger.error("push send failed", { service, statusCode, error: error instanceof Error ? error.name : "unknown" });
      results.push({ service, ok: false, statusCode });
    }
  }
  return results;
}
