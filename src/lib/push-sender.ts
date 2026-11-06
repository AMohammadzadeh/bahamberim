import webpush from "web-push";
import { config } from "./config";
import { logger } from "./logger";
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

/** Waits before each retry of a send: two retries, after 1 s and then 3 s. */
const RETRY_DELAYS_MS = [1_000, 3_000];

/**
 * True when another try might get through: the push service could not be reached or timed out (no
 * status), is overloaded (429) or failed (5xx). Any other answer, such as 404/410 for a gone
 * subscription, would be the same the next time.
 */
export function worthRetrying(error: unknown): boolean {
  const statusCode = statusCodeOf(error);
  return statusCode === null || statusCode === 429 || statusCode >= 500;
}

/** The push service's HTTP answer carried by a web-push error, or null when there was no answer. */
function statusCodeOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return null;
  return typeof error.statusCode === "number" ? error.statusCode : null;
}

/**
 * The real sender: web-push signs each message with our VAPID keys and posts it to the push service.
 * Google's service is reached unreliably from Iran, so a failed send is tried again (see worthRetrying).
 */
export function createPushSender({ retryDelaysMs = RETRY_DELAYS_MS }: { retryDelaysMs?: number[] } = {}): PushSender {
  if (!pushConfigured()) throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set");
  return {
    async send(sub, message) {
      const subscription = { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } };
      const payload = JSON.stringify(message);
      const options = {
        // the push service contacts this address if our messages cause trouble
        vapidDetails: { subject: vapidSubject(config.appUrl), publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
        // a phone cut off from its push service for hours still gets the change when it is back
        TTL: 24 * 60 * 60,
        // high priority: Android delivers it while the phone is idle instead of holding it
        urgency: "high" as const,
        timeout: 10_000,
      };
      // a bad key or an oversized message also fails without a status; it throws here, once, so the
      // loop below only ever sees failures of the request itself and never logs them as a network problem
      webpush.generateRequestDetails(subscription, payload, options);
      for (let attempt = 1; ; attempt++) {
        try {
          const result = await webpush.sendNotification(subscription, payload, options);
          return { statusCode: result.statusCode };
        } catch (error) {
          const delay = retryDelaysMs[attempt - 1];
          if (delay === undefined || !worthRetrying(error)) throw error;
          // which leg fails shows in the log: retries here mean our server could not reach the push service;
          // attempt is the number of the try about to start
          const statusCode = statusCodeOf(error);
          logger.info("push retry", { service: new URL(sub.endpoint).hostname, attempt: attempt + 1, statusCode });
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    },
  };
}
