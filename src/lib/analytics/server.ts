import { headers } from "next/headers";
import { after } from "next/server";
import { ANALYTICS_EVENTS, type EventProps, type ServerEventName, buildEvent } from "./events";
import { prepareSend } from "./sender";

/** For server actions, after the core function succeeded. Adds no wait and cannot fail the action. */
export async function trackServerEvent<N extends ServerEventName>(name: N, props: EventProps<N> = {} as EventProps<N>): Promise<void> {
  try {
    const send = prepareSend(buildEvent(name, props, ANALYTICS_EVENTS[name].path), await headers());
    if (send) after(send);
  } catch {
    // Analytics never affects a user.
  }
}
