import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { users } from "../db/schema";
import { acceptInvite, ensureInvite } from "./invites";
import type { Mailer } from "./mailer";
import { addPlace, deletePlace } from "./places";
import type { PushMessage, PushQueue } from "./push";
import { worldWithList } from "./test-helpers";
import { markVisited, reopenPlace } from "./visits";

/** Records what would be handed off for sending after the response. */
function fakeQueue(): PushQueue & { queued: { userId: string; message: PushMessage }[] } {
  const queued: { userId: string; message: PushMessage }[] = [];
  return { queued, toUser: (userId, message) => void queued.push({ userId, message }) };
}

async function withSara() {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  return w;
}

describe("phone notifications for list activity", () => {
  it("tell the other members, not the person acting, with the list as the title and a link to it", async () => {
    const w = await withSara();
    const push = fakeQueue();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه لمیز" }, new Date(), push);
    expect(push.queued).toEqual([
      { userId: w.sara, message: { title: "لیست «با سارا»", body: "علی «کافه لمیز» رو به لیست اضافه کرد.", url: `/l/${w.listId}` } },
    ]);
  });

  it("say what happened for each kind of change", async () => {
    const w = await withSara();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" });
    const push = fakeQueue();
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), w.mailer, push);
    await reopenPlace(w.db, w.ali, place.id, w.mailer, push);
    await deletePlace(w.db, w.ali, place.id, new Date(), w.mailer, push);
    expect(push.queued.map((q) => q.message.body)).toEqual([
      "علی «کافه» رو برد به رفته‌ها.",
      "علی «کافه» رو برگردوند به نرفته‌ها.",
      "علی «کافه» رو از لیست حذف کرد.",
    ]);
  });

  it("are not silenced by the email switches, so an email's unsubscribe link only stops email", async () => {
    const w = await withSara();
    await w.db.update(users).set({ notifyAdded: false, notifyRemoved: false, notifyStatus: false }).where(eq(users.id, w.sara));
    const push = fakeQueue();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" }, new Date(), push);
    expect(push.queued.map((q) => q.userId)).toEqual([w.sara]);
  });

  it("follow the member's phone switch for each kind of change, and leave their email alone", async () => {
    const w = await withSara();
    await w.db.update(users).set({ pushAdded: false }).where(eq(users.id, w.sara));
    const push = fakeQueue();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" }, new Date(), push);
    expect(push.queued).toEqual([]);
    expect((await w.db.query.emails.findMany()).map((m) => m.kind)).toEqual(["place_added"]);

    await w.db.update(users).set({ pushStatus: false }).where(eq(users.id, w.sara));
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-10-01" }, new Date(), w.mailer, push);
    await reopenPlace(w.db, w.ali, place.id, w.mailer, push);
    await deletePlace(w.db, w.ali, place.id, new Date(), w.mailer, push);
    expect(push.queued.map((q) => q.message.body)).toEqual(["علی «کافه» رو از لیست حذف کرد."]);

    await w.db.update(users).set({ pushRemoved: false, pushAdded: true }).where(eq(users.id, w.sara));
    const other = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "پارک" }, new Date(), push);
    await deletePlace(w.db, w.ali, other.id, new Date(), w.mailer, push);
    expect(push.queued.map((q) => q.message.body).slice(1)).toEqual(["علی «پارک» رو به لیست اضافه کرد."]);
  });

  it("reach a member who has no email, such as a username account", async () => {
    const w = await withSara();
    await w.db.update(users).set({ email: null }).where(eq(users.id, w.sara));
    const push = fakeQueue();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "کافه" }, new Date(), push);
    expect(push.queued.map((q) => q.userId)).toEqual([w.sara]);
  });

  it("still go out when the email to the same person fails", async () => {
    const w = await withSara();
    const failing: Mailer = { send: async () => Promise.reject(new Error("smtp down")) };
    const push = fakeQueue();
    const log = console.error;
    console.error = () => {};
    try {
      await addPlace(w.db, failing, w.ali, w.listId, { name: "کافه" }, new Date(), push);
    } finally {
      console.error = log;
    }
    expect(push.queued.map((q) => q.userId)).toEqual([w.sara]);
  });
});
