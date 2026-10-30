import { eq } from "drizzle-orm";
import { config } from "../config";
import { memberships, users } from "../db/schema";
import type { Db } from "../db/types";
import type { Mailer } from "./mailer";
import { unsubscribeUrl } from "./unsubscribe";
import { renderPlaceEmail, type PlaceEmailEvent } from "./activity-email";

/** What happened to a place, for the emails the other members of its list get. */
export type PlaceEvent = PlaceEmailEvent;

const EVENT = {
  added: {
    kind: "place_added",
    unsub: "added",
    pref: "notifyAdded",
  },
  removed: {
    kind: "place_removed",
    unsub: "removed",
    pref: "notifyRemoved",
  },
  visited: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
  },
  reopened: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
  },
} as const;

/**
 * Emails every other member of the list who has that kind of email switched on.
 * People who signed up with a username and have no verified email cannot be emailed.
 */
export async function notifyPlaceEvent(
  db: Db,
  mailer: Mailer,
  event: PlaceEvent,
  input: { listId: string; listName: string; actorId: string; placeName: string },
): Promise<void> {
  const e = EVENT[event];
  const people = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      notifyAdded: users.notifyAdded,
      notifyRemoved: users.notifyRemoved,
      notifyStatus: users.notifyStatus,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.listId, input.listId));
  const words = {
    actor: people.find((p) => p.id === input.actorId)?.name ?? "یکی از اعضا",
    place: input.placeName,
    list: input.listName,
  };
  for (const person of people) {
    if (person.id === input.actorId || !person[e.pref] || !person.email) continue;
    await mailer.send({
      to: person.email,
      kind: e.kind,
      ...renderPlaceEmail({
        ...words,
        event,
        listId: input.listId,
        appUrl: config.appUrl,
        restoreDays: config.restoreDays,
        unsubscribeUrl: unsubscribeUrl(config.appUrl, person.id, e.unsub),
      }),
    });
  }
}
