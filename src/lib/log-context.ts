import { randomUUID } from "node:crypto";
import { z } from "zod";

const STATIC_ROUTES = new Set([
  "/", "/signin", "/signin/password", "/signin/code", "/onboarding/name", "/lists", "/lists/new",
  "/profile", "/profile/types", "/profile/notifications", "/join", "/unsubscribe", "/privacy", "/terms",
  "/share", "/share/receive", "/api/health", "/api/cron/reminders", "/dev/emails",
]);

/** Never log raw paths: even unknown paths can contain personal data. Queries are not accepted. */
export function logRoute(pathname: string): string {
  const path = pathname === "/" ? pathname : pathname.replace(/\/$/, "");
  if (STATIC_ROUTES.has(path)) return path;
  if (/^\/join\/[^/]+$/.test(path)) return "/join/[token]";
  const list = path.match(/^\/l\/[^/]+((?:\/(?:visited|types|invite|settings|pick|add|add\/pin|add\/link|add\/form))?)$/);
  if (list) return `/l/[listId]${list[1]}`;
  const place = path.match(/^\/p\/[^/]+((?:\/(?:location|edit))?)$/);
  if (place) return `/p/[placeId]${place[1]}`;
  return "/[unmatched]";
}

const contextSchema = z.object({
  requestId: z.uuid().brand<"RequestId">(),
  route: z.string().refine((route) => route === logRoute(route)).brand<"LogRoute">(),
});
export type LogContext = z.infer<typeof contextSchema>;

export function createLogContext(pathname: string): LogContext {
  return contextSchema.parse({ requestId: randomUUID(), route: logRoute(pathname) });
}

/** Only our generated UUID and a route template may cross the request-header boundary. */
export function readLogContext(headers: Pick<Headers, "get">): LogContext | undefined {
  const parsed = contextSchema.safeParse({ requestId: headers.get("x-request-id"), route: headers.get("x-log-route") });
  return parsed.success ? parsed.data : undefined;
}
