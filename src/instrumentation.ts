import { captureRequestError, httpIntegration, init } from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry-options";

export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const options = sentryOptions();
  init({
    ...options,
    // these two only serve tracing and per-request session counts, which this app does not send
    enableRuntimeChannelInjection: false,
    integrations: (defaults) => [...options.integrations(defaults), httpIntegration({ sessions: false })],
  });
}

export const onRequestError = captureRequestError;
