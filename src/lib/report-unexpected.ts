import { captureException } from "@sentry/nextjs";

/** Reports a failure nobody expected. Never throws and never waits, so it cannot change what the person sees. */
export function reportUnexpected(error: unknown): void {
  try {
    captureException(error);
  } catch {
    // the caller has already logged the error
  }
}
