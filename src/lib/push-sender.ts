import webpush from "web-push";
import { config } from "./config";
import { SUPPORT_EMAIL } from "./core/login-email";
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

/**
 * The contact the push service sees in our signed token. web-push refuses anything but an https: or
 * mailto: address, and Apple rejects https://localhost, so a stack that is not on a public https name
 * (http://localhost, a LAN address, an IP) uses the support address instead of failing every send.
 */
export function vapidSubject(appUrl: string): string {
  try {
    const url = new URL(appUrl);
    const host = url.hostname;
    // a public name has a dot and is not an IP address (IPv4 digits, or IPv6 in brackets)
    const publicName = host.includes(".") && !/^[\d.]+$/.test(host) && !host.startsWith("[") && !host.endsWith(".localhost");
    if (url.protocol === "https:" && publicName) return url.origin;
  } catch {
    // not a URL: fall through to the support address
  }
  return `mailto:${SUPPORT_EMAIL}`;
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
          vapidDetails: { subject: vapidSubject(config.appUrl), publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
          TTL: 60 * 60,
          timeout: 10_000,
        },
      );
      return { statusCode: result.statusCode };
    },
  };
}
