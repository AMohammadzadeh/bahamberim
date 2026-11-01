import type { ErrorEvent, EventHint } from "@sentry/nextjs";
import { DomainError } from "@/lib/core/errors";
import { scrubEvent } from "@/lib/scrub-event";

const SESSION_INTEGRATIONS = new Set(["BrowserSession", "ProcessSession"]);

/** The same settings for the server and the browser. Without a DSN the SDK stays off and sends nothing. */
export function sentryOptions() {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
    sendDefaultPii: false,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    // errors only: no tracing (no sample rate set), no sessions, no usage reports
    sendClientReports: false,
    integrations: <T extends { name: string }>(defaults: T[]) => defaults.filter(({ name }) => !SESSION_INTEGRATIONS.has(name)),
    beforeSend(event: ErrorEvent, hint: EventHint) {
      return hint.originalException instanceof DomainError ? null : scrubEvent(event);
    },
  };
}
