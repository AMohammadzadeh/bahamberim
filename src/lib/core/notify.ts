import { logger } from "../logger";
import { notificationWork } from "./notification-work";
import { eq } from "drizzle-orm";
import { config } from "../config";
import { memberships, users } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import type { Mailer } from "./mailer";
import type { PushMessage, PushQueue } from "./push";
import { unsubscribeUrl } from "./unsubscribe";
import { listPath, renderPlaceEmail, type PlaceEmailEvent } from "./activity-email";

/** What happened to a place, for the emails and phone notifications the other members of its list get. */
export type PlaceEvent = PlaceEmailEvent;

const EVENT = {
  added: {
    kind: "place_added",
    unsub: "added",
    pref: "notifyAdded",
    push: "pushAdded",
  },
  removed: {
    kind: "place_removed",
    unsub: "removed",
    pref: "notifyRemoved",
    push: "pushRemoved",
  },
  visited: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
    push: "pushStatus",
  },
  reopened: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
    push: "pushStatus",
  },
} as const;

interface PlaceEmailInput {
  listId: string;
  listName: string;
  actorId: string;
  placeName: string;
}

/** The phone notification for an event: the list as the title, what happened as the body. */
function placePush(event: PlaceEvent, words: { actor: string; place: string; list: string }, listId: string): PushMessage {
  const body = {
    added: `${words.actor} «${words.place}» رو به لیست اضافه کرد.`,
    removed: `${words.actor} «${words.place}» رو از لیست حذف کرد.`,
    visited: `${words.actor} «${words.place}» رو برد به رفته‌ها.`,
    reopened: `${words.actor} «${words.place}» رو برگردوند به نرفته‌ها.`,
  }[event];
  return { title: `لیست «${words.list}»`, body, url: listPath(listId) };
}

/**
 * Tells every other member of the list. Each channel has its own per-kind switches: phone
 * notifications go to those with that kind on for phones (handed to the push queue, sent after the
 * response, to every phone they subscribed); emails go to those with that kind of email on and a
 * verified email. An email's unsubscribe link changes only the email switches, so it never
 * silences a phone.
 * The change is already saved by now, so a mail failure stays ours: it is logged, the person
 * acting never sees it. Other recipients are still attempted unless the mail budget is exhausted.
 */
export async function notifyPlaceEvent(
  db: Db,
  mailer: Mailer,
  event: PlaceEvent,
  input: PlaceEmailInput,
  push?: PushQueue,
): Promise<void> {
  await notificationWork(async () => {
    try {
      await sendPlaceNotifications({ db, mailer, push, event, input });
    } catch (error) {
      logFailure(error, event, input.listId);
    }
  });
}

function logFailure(error: unknown, event: PlaceEvent, listId: string): void {
  // Only the code: an error's message can carry a recipient's address.
  const reason = error instanceof DomainError ? error.code : "unexpected";
  logger.error("place notification failed", { event, listId, reason });
}

async function sendPlaceNotifications({
  db,
  mailer,
  push,
  event,
  input,
}: {
  db: Db;
  mailer: Mailer;
  push?: PushQueue;
  event: PlaceEvent;
  input: PlaceEmailInput;
}): Promise<void> {
  const e = EVENT[event];
  const people = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      notifyAdded: users.notifyAdded,
      notifyRemoved: users.notifyRemoved,
      notifyStatus: users.notifyStatus,
      pushAdded: users.pushAdded,
      pushRemoved: users.pushRemoved,
      pushStatus: users.pushStatus,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.listId, input.listId));
  const words = {
    actor: people.find((p) => p.id === input.actorId)?.name ?? "یکی از اعضا",
    place: input.placeName,
    list: input.listName,
  };
  const others = people.filter((p) => p.id !== input.actorId);
  // pushes first: queuing never fails, so a failing email below cannot cost anyone their notification
  if (push) {
    const message = placePush(event, words, input.listId);
    for (const person of others) if (person[e.push]) push.toUser(person.id, message);
  }
  for (const person of others) {
    if (!person[e.pref] || !person.email) continue;
    try {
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
    } catch (error) {
      logFailure(error, event, input.listId);
      if (error instanceof DomainError && error.code === "rate_limited") break;
    }
  }
}
