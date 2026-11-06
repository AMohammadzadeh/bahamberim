import { AsyncLocalStorage } from "node:async_hooks";
import { createLogger } from "./log";
import type { LogContext } from "./log-context";

const requestContext = new AsyncLocalStorage<LogContext | undefined>();

/** Established once at the request boundary; all awaited domain work inherits the scope. */
export function withLogContext<T>(context: LogContext | undefined, fn: () => T): T {
  return requestContext.run(context, fn);
}

export const logger = {
  info(message: string, fields?: Record<string, unknown>) { createLogger(requestContext.getStore()).info(message, fields); },
  warn(message: string, fields?: Record<string, unknown>) { createLogger(requestContext.getStore()).warn(message, fields); },
  error(message: string, fields?: Record<string, unknown>) { createLogger(requestContext.getStore()).error(message, fields); },
};
