import { z } from "zod";
import { PLACE_METHODS } from "../product-event";

/**
 * The product events, in one place. A name here is a goal in the Plausible dashboard.
 *
 * "server" events are sent after the core function succeeded, from the visitor's own request.
 * "browser" events are things only the browser sees; they go through our own /api/e.
 */
export { PLACE_METHODS };
export type PlaceMethod = (typeof PLACE_METHODS)[number];

const REDACTED = "_id_";

export const ANALYTICS_EVENTS = {
  pageview: { source: "browser" },
  list_created: { source: "server", path: "/lists/new" },
  invite_sent: { source: "browser" },
  invite_opened: { source: "browser" },
  invite_accepted: { source: "server", path: `/join/${REDACTED}` },
  place_added: { source: "server", path: `/l/${REDACTED}/add/form`, props: { method: PLACE_METHODS } },
  pick_tapped: { source: "browser" },
  visit_recorded: { source: "server", path: `/p/${REDACTED}` },
} as const;

type Events = typeof ANALYTICS_EVENTS;
export type AnalyticsEventName = keyof Events;
export type BrowserEventName = { [N in AnalyticsEventName]: Events[N]["source"] extends "browser" ? N : never }[AnalyticsEventName];
export type ServerEventName = Exclude<AnalyticsEventName, BrowserEventName>;
export type EventProps<N extends AnalyticsEventName> = Events[N] extends { props: infer P }
  ? { [K in keyof P]?: P[K] extends readonly (infer V)[] ? V : never }
  : Record<string, never>;

declare const built: unique symbol;

/** Only buildEvent can make one, so a raw path or unlisted property cannot reach the sender. */
export type AnalyticsEvent = {
  readonly name: AnalyticsEventName;
  readonly path: string;
  readonly props: Readonly<Record<string, string>>;
  readonly [built]: true;
};

/** Every fixed word in our routes. Anything else in a path may be an ID or a token, so it never leaves. */
const PATH_WORDS = new Set(
  "add code dev edit emails form invite join l link lists location name new onboarding p password pick pin profile settings signin types unsubscribe visited".split(" "),
);

/** The path with no query or fragment (they can hold tokens), and only known route words. */
export function redactPath(path: string): string {
  const segments = path.split(/[?#]/, 1)[0].split("/").filter(Boolean);
  return `/${segments.map((segment) => (PATH_WORDS.has(segment) ? segment : REDACTED)).join("/")}`;
}

/** The only way an event is made: properties and values not on its list, and raw paths, are dropped here. */
export function buildEvent(name: AnalyticsEventName, rawProps: Record<string, unknown>, path: string): AnalyticsEvent {
  const allowed: Record<string, readonly string[]> = "props" in ANALYTICS_EVENTS[name] ? (ANALYTICS_EVENTS[name] as { props: Record<string, readonly string[]> }).props : {};
  const props: Record<string, string> = {};
  for (const [key, values] of Object.entries(allowed)) {
    const value = rawProps[key];
    if (typeof value === "string" && values.includes(value)) props[key] = value;
  }
  return { name, path: redactPath(path), props } as AnalyticsEvent;
}

const BROWSER_EVENT_NAMES = Object.entries(ANALYTICS_EVENTS)
  .filter(([, event]) => event.source === "browser")
  .map(([name]) => name) as [BrowserEventName, ...BrowserEventName[]];

const BrowserEventBody = z.object({ name: z.enum(BROWSER_EVENT_NAMES), path: z.string() });

/** Reads what a browser posted to /api/e. It can only name a browser event, and never sets properties. */
export function parseBrowserEvent(body: string): AnalyticsEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return null;
  }
  const result = BrowserEventBody.safeParse(parsed);
  return result.success ? buildEvent(result.data.name, {}, result.data.path) : null;
}
