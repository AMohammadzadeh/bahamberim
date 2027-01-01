import { AsyncLocalStorage } from "node:async_hooks";
import { logger } from "../logger";

const schedulers = new AsyncLocalStorage<(job: () => Promise<void>) => void>();

export function withNotificationWork<T>(defer: (job: () => Promise<void>) => void, work: () => T): T {
  return schedulers.run(defer, work);
}

/** Request adapters defer; standalone callers explicitly await delivery. No detached promises. */
export async function notificationWork(job: () => Promise<void>): Promise<void> {
  const defer = schedulers.getStore();
  if (!defer) return job();
  try {
    defer(job);
  } catch {
    logger.error("place notification scheduling failed");
  }
}
