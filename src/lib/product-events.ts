import { cache } from "react";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { ACQUISITION_COOKIE, VISITOR_COOKIE, parseAcquisitionSession, parseVisitorId } from "./acquisition";
import { config } from "./config";
import { createEventRecorder, recordEvent, withEventRecorder } from "./core/events";
import { getDb } from "./db";

const requestRecorder = cache(async () => {
  const incoming = await headers();
  // Rendering/prefetching a link is not a human funnel action.
  if (incoming.has("next-router-prefetch") || incoming.get("purpose") === "prefetch" || /bot|crawler|spider|preview/i.test(incoming.get("user-agent") ?? "")) return null;
  const store = await cookies();
  const visitorId = parseVisitorId(store.get(VISITOR_COOKIE)?.value);
  const session = parseAcquisitionSession(store.get(ACQUISITION_COOKIE)?.value);
  return createEventRecorder({ db: getDb, context: visitorId && session ? { ...session, visitorId } : null, defer: after });
});

/** The only framework adapter. The operations themselves decide which events succeeded. */
export async function withProductEvents<T>(work: () => Promise<T>): Promise<T> {
  if (!config.productEvents) return work();
  const recorder = await requestRecorder();
  return recorder ? withEventRecorder(recorder, work) : work();
}

/** One landing per acquisition session; the session ID deduplicates repeated renders. */
export async function recordLanding(): Promise<void> {
  if (!config.productEvents) return;
  const store = await cookies();
  if (!parseVisitorId(store.get(VISITOR_COOKIE)?.value) || !parseAcquisitionSession(store.get(ACQUISITION_COOKIE)?.value)) return;
  await withProductEvents(async () => { recordEvent({ type: "session_started", userId: null, listId: null, props: {} }); });
}
