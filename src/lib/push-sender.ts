import webpush from "web-push";
import { config } from "./config";
import type { PushSender } from "./core/push";

/**
 * The public half of the key pair, handed to the page at request time (not built into the bundle),
 * so a deploy only needs runtime variables. Null when phone notifications are not set up.
 */
export function pushPublicKey(): string | null {
  return pushConfigured() ? (process.env.VAPID_PUBLIC_KEY as string) : null;
}

/** True when the server has a VAPID key pair (the keys that sign phone notifications). */
export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

/** The real sender: web-push signs each message with our VAPID keys and posts it to the push service. */
export function createPushSender(): PushSender {
  if (!pushConfigured()) throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set");
  return {
    async send(sub, message) {
      const result = await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(message),
        {
          // the push service contacts this address if our messages cause trouble
          vapidDetails: { subject: config.appUrl, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: 60 * 60,
          timeout: 10_000,
        },
      );
      return { statusCode: result.statusCode };
    },
  };
}
