import { isIP } from "node:net";
import type { AnalyticsEvent } from "./events";

/** Longer than Plausible normally takes; the send runs after the response, so no one waits for it. */
const SEND_TIMEOUT_MS = 2000;

type Env = Record<string, string | undefined>;

/** Both variables set and the host a real address, or analytics is off. */
export function plausibleConfig(env: Env = process.env): { host: string; domain: string } | null {
  const domain = env.PLAUSIBLE_DOMAIN?.trim();
  const host = env.PLAUSIBLE_HOST?.trim();
  if (!domain || !host || !URL.canParse(host)) return null;
  const { protocol, origin } = new URL(host);
  return protocol === "http:" || protocol === "https:" ? { host: origin, domain } : null;
}

/** The same reading as the sign-in throttle: x-real-ip, otherwise the entry our proxy appended. */
function visitorAddress(headers: Headers): string | null {
  const address = headers.get("x-real-ip")?.trim() ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return address && isIP(address) ? address : null;
}

/**
 * The send for one event, to run after the response, or null when there is nothing to send.
 * Plausible counts visitors by browser and address (no cookies), so both must be the visitor's
 * own; without them every visitor would look like this server. The send itself never throws.
 */
export function prepareSend(event: AnalyticsEvent, headers: Headers, env: Env = process.env): (() => Promise<void>) | null {
  const config = plausibleConfig(env);
  const userAgent = headers.get("user-agent");
  const address = visitorAddress(headers);
  if (!config || !userAgent || !address) return null;

  return async () => {
    try {
      await fetch(`${config.host}/api/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": userAgent, "X-Forwarded-For": address },
        body: JSON.stringify({
          domain: config.domain,
          name: event.name,
          url: `https://${config.domain}${event.path}`,
          ...(Object.keys(event.props).length > 0 ? { props: event.props } : {}),
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
    } catch {
      // Analytics never affects a user, and a lost event is not worth a log line per pageview.
    }
  };
}
