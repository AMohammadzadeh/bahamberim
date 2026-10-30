import { eq } from "drizzle-orm";
import { config } from "../config";
import { memberships, users } from "../db/schema";
import type { Db } from "../db/types";
import type { Mailer } from "./mailer";
import { unsubscribeUrl } from "./unsubscribe";

/** What happened to a place, for the emails the other members of its list get. */
export type PlaceEvent = "added" | "removed" | "visited" | "reopened";

type Words = { actor: string; place: string; list: string };

const EVENT = {
  added: {
    kind: "place_added",
    unsub: "added",
    pref: "notifyAdded",
    subject: (w: Words) => `«${w.place}» به لیست «${w.list}» اضافه شد`,
    text: (w: Words) => `${w.actor} جای «${w.place}» رو به لیست «${w.list}» اضافه کرد.`,
  },
  removed: {
    kind: "place_removed",
    unsub: "removed",
    pref: "notifyRemoved",
    subject: (w: Words) => `«${w.place}» از لیست «${w.list}» حذف شد`,
    text: (w: Words) => `${w.actor} جای «${w.place}» رو از لیست «${w.list}» حذف کرد. تا ۳۰ روز می‌شه از تنظیمات لیست برش گردوند.`,
  },
  visited: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
    subject: (w: Words) => `«${w.place}» رفته شد`,
    text: (w: Words) => `${w.actor} برای «${w.place}» توی لیست «${w.list}» «رفتیم» رو ثبت کرد.`,
  },
  reopened: {
    kind: "place_status",
    unsub: "status",
    pref: "notifyStatus",
    subject: (w: Words) => `«${w.place}» برگشت به نرفته‌ها`,
    text: (w: Words) => `${w.actor} «${w.place}» رو توی لیست «${w.list}» دوباره به «نرفته‌ها» برگردوند.`,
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
  const words: Words = {
    actor: people.find((p) => p.id === input.actorId)?.name ?? "یکی از اعضا",
    place: input.placeName,
    list: input.listName,
  };
  for (const person of people) {
    if (person.id === input.actorId || !person[e.pref] || !person.email) continue;
    await mailer.send({
      to: person.email,
      kind: e.kind,
      subject: e.subject(words),
      body:
        `${e.text(words)}\n\n` +
        `${config.appUrl}/l/${input.listId}\n\n` +
        `برای خاموش کردن این ایمیل‌ها: ${unsubscribeUrl(config.appUrl, person.id, e.unsub)}`,
    });
  }
}
