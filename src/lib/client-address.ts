import { isIP } from "node:net";
import { config } from "./config";

/**
 * The address attempts are counted against. Only x-forwarded-for is read: each proxy appends
 * the address it saw, so counting from the right skips anything a client wrote. x-real-ip is
 * ignored because a proxy that does not set it (Caddy, for one) passes the client's value on.
 * Anything unreadable shares one bucket, so a bad value can never earn a fresh limit.
 */
export function clientAddress(headers: Headers, trustedProxies: number = config.trustedProxyHops): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()) ?? [];
  const entry = forwarded[forwarded.length - trustedProxies];
  return entry && isIP(entry) ? entry : "unknown";
}
