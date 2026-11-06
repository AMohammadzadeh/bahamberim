import { headers } from "next/headers";
import { createLogger } from "./log";
import { readLogContext } from "./log-context";

/** Next owns request isolation, including actions and their after() tasks. No process-global ID. */
async function requestLogger() {
  try {
    return createLogger(readLogContext(await headers()));
  } catch {
    // Jobs and tests outside an HTTP request have no request context.
    return createLogger();
  }
}

export const logger = {
  async info(message: string, fields?: Record<string, unknown>) { (await requestLogger()).info(message, fields); },
  async warn(message: string, fields?: Record<string, unknown>) { (await requestLogger()).warn(message, fields); },
  async error(message: string, fields?: Record<string, unknown>) { (await requestLogger()).error(message, fields); },
};
