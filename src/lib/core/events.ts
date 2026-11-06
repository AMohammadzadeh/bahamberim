import { AsyncLocalStorage } from "node:async_hooks";
import type { AcquisitionSession } from "../acquisition";
import { events } from "../db/schema";
import type { Db } from "../db/types";
import { type ProductEvent, productEventSchema } from "../product-event";

export type EventContext = AcquisitionSession & { visitorId: string };
type EventRecorder = (event: ProductEvent, createdAt: Date) => void;
const recorders = new AsyncLocalStorage<EventRecorder>();

export function withEventRecorder<T>(recorder: EventRecorder, work: () => T): T {
  return recorders.run(recorder, work);
}

/** Core operations emit only once their work succeeds. No request/framework dependency. */
export function recordEvent(event: ProductEvent, createdAt = new Date()): void {
  try {
    recorders.getStore()?.(event, createdAt);
  } catch {
    // Even a queue/scheduler failure cannot turn a saved action into an error.
    console.error(JSON.stringify({ level: "error", message: "product event scheduling failed", type: event.type }));
  }
}

/** The adapter supplies after-response scheduling; tests drain the same queue explicitly. */
export function createEventRecorder(options: {
  db: () => Promise<Db>;
  context: EventContext | null;
  defer: (job: () => Promise<void>) => void;
}): EventRecorder {
  return (event, createdAt) => {
    options.defer(async () => {
      try {
        const parsed = productEventSchema.parse(event);
        const db = await options.db();
        await db.insert(events).values({
          ...parsed,
          // Re-rendering a layout must not multiply sessions.
          id: parsed.type === "session_started" && options.context ? options.context.id : crypto.randomUUID(),
          visitorId: options.context?.visitorId ?? null,
          sessionId: options.context?.id ?? null,
          acquisition: options.context?.acquisition ?? null,
          createdAt,
        }).onConflictDoNothing();
      } catch {
        // No raw SQL exception: it can contain parameters and personal product data.
        console.error(JSON.stringify({ level: "error", message: "product event write failed", type: event.type }));
      }
    });
  };
}
