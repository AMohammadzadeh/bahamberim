import { headers } from "next/headers";
import { readLogContext } from "./log-context";
import { withLogContext } from "./logger";

/** Thin Next adapter: no framework APIs enter the logger or domain code. */
export async function withRequestLogging<T>(fn: () => Promise<T>): Promise<T> {
  let context;
  try {
    context = readLogContext(await headers());
  } catch {
    // Jobs and tests outside an HTTP request have no request context.
  }
  return withLogContext(context, fn);
}
