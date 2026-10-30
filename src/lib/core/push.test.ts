import { describe, expect, it } from "vitest";
import { pushSubscriptions } from "../db/schema";
import { type PushSender, removePushSubscription, savePushSubscription, sendPushToUser } from "./push";
import { newWorld } from "./test-helpers";

const sub = (n: number, host = "fcm.googleapis.com") => ({ endpoint: `https://${host}/send/${n}`, keys: { p256dh: `p${n}`, auth: `a${n}` } });
const message = { title: "t", body: "b", url: "/" };

/** A fake push service: answers each endpoint with the given status, or throws like web-push does. */
function fakeSender(answers: Record<string, number>): PushSender & { sent: string[] } {
  const sent: string[] = [];
  return {
    sent,
    async send(s) {
      sent.push(s.endpoint);
      const statusCode = answers[s.endpoint] ?? 201;
      if (statusCode >= 400) throw Object.assign(new Error(`Received unexpected response code ${statusCode}`), { statusCode });
      return { statusCode };
    },
  };
}

describe("phone notification subscriptions", () => {
  it("saves a phone once and moves it to whoever subscribes it last", async () => {
    const w = await newWorld();
    await savePushSubscription(w.db, w.ali, sub(1));
    await savePushSubscription(w.db, w.ali, sub(1));
    await savePushSubscription(w.db, w.sara, sub(1));
    const rows = await w.db.select().from(pushSubscriptions);
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe(w.sara);
  });

  it("accepts only the browsers' push services, so the server never calls an address a person chose", async () => {
    const w = await newWorld();
    const keys = { p256dh: "p", auth: "a" };
    for (const endpoint of [
      "http://fcm.googleapis.com/x",
      "https://x.test/1",
      "https://169.254.169.254/latest",
      "https://fcm.googleapis.com.evil.test/x",
      "https://evilpush.apple.com.test/x",
      "https://user:pw@fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
    ]) {
      await expect(savePushSubscription(w.db, w.ali, { endpoint, keys })).rejects.toMatchObject({ code: "invalid" });
    }
    await savePushSubscription(w.db, w.ali, { endpoint: "https://web.push.apple.com/abc", keys });
    await savePushSubscription(w.db, w.ali, { endpoint: "https://updates.push.services.mozilla.com/wpush/v2/abc", keys });
    expect(await w.db.select().from(pushSubscriptions)).toHaveLength(2);
  });

  it("removes only the person's own phone", async () => {
    const w = await newWorld();
    await savePushSubscription(w.db, w.ali, sub(1));
    await removePushSubscription(w.db, w.sara, sub(1).endpoint);
    expect(await w.db.select().from(pushSubscriptions)).toHaveLength(1);
    await removePushSubscription(w.db, w.ali, sub(1).endpoint);
    expect(await w.db.select().from(pushSubscriptions)).toHaveLength(0);
  });
});

describe("sending a phone notification", () => {
  it("sends to each of the person's phones and reports each push service's answer", async () => {
    const w = await newWorld();
    await savePushSubscription(w.db, w.ali, sub(1));
    await savePushSubscription(w.db, w.ali, sub(2, "web.push.apple.com"));
    await savePushSubscription(w.db, w.sara, sub(3));
    const sender = fakeSender({ [sub(2, "web.push.apple.com").endpoint]: 500 });
    const results = await sendPushToUser(w.db, sender, w.ali, message);
    expect(sender.sent).toHaveLength(2);
    expect(results).toEqual([
      { service: "fcm.googleapis.com", ok: true, statusCode: 201 },
      { service: "web.push.apple.com", ok: false, statusCode: 500 },
    ]);
  });

  it("forgets a phone the push service says is gone", async () => {
    const w = await newWorld();
    await savePushSubscription(w.db, w.ali, sub(1));
    await sendPushToUser(w.db, fakeSender({ [sub(1).endpoint]: 410 }), w.ali, message);
    expect(await w.db.select().from(pushSubscriptions)).toHaveLength(0);
  });
});
