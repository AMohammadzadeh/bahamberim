import { describe, expect, it, vi } from "vitest";
import { updateProfile } from "./auth";
import { acceptInvite, ensureInvite } from "./invites";
import { addPlace } from "./places";
import { sendWeeklyReminders } from "./reminders";
import { unsubscribe, unsubscribeUrl } from "./unsubscribe";
import { markVisited } from "./visits";
import { worldWithList } from "./test-helpers";

const DAY = 86_400_000;
const t0 = new Date("2026-02-01T09:00:00Z");

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("weekly reminder", () => {
  it("suggests a few waiting places, important ones first", async () => {
    const w = await worldWithList();
    const send = vi.spyOn(w.mailer, "send");
    for (const [name, priority] of [["الف", "low"], ["ب", "high"], ["ج", "normal"], ["د", "high"], ["ه", "low"]] as const) {
      await addPlace(w.db, w.mailer, w.ali, w.listId, { name, priority });
    }
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toBe(1);
    const [mail] = await w.db.query.emails.findMany();
    expect(mail).toMatchObject({ to: "ali@example.com", kind: "weekly_reminder" });
    expect(mail.body).toContain("ب");
    expect(mail.body).toContain("د");
    expect(mail.body.split("•").length - 1).toBe(3);
    expect(mail.body).toContain("/unsubscribe?");
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      kind: "weekly_reminder",
      html: expect.stringContaining("خاموش کردن یادآوری هفتگی"),
    }));
  });

  it("sends nothing to people with nothing waiting", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01" });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toBe(0);
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toBe(0);
  });

  it("sends once a week at most", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toBe(1);
    expect(await sendWeeklyReminders(w.db, w.mailer, new Date(t0.getTime() + 2 * DAY))).toBe(0);
    expect(await sendWeeklyReminders(w.db, w.mailer, new Date(t0.getTime() + 7 * DAY))).toBe(1);
  });

  it("respects the switch and reaches every member", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await w.db.delete((await import("../db/schema")).emails);
    await updateProfile(w.db, w.sara, { remindWeekly: false });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toBe(1);
    const mails = await w.db.query.emails.findMany();
    expect(mails.map((m) => m.to)).toEqual(["ali@example.com"]);
  });
});

describe("unsubscribe links", () => {
  it("turns the matching switch off", async () => {
    const w = await worldWithList();
    const url = new URL(unsubscribeUrl("http://x.test", w.ali, "reminder"));
    await unsubscribe(w.db, url.searchParams.get("u")!, url.searchParams.get("kind")!, url.searchParams.get("k")!);
    const { getSessionUser, createSession } = await import("./auth");
    const me = await getSessionUser(w.db, await createSession(w.db, w.ali));
    expect(me).toMatchObject({ remindWeekly: false, notifyAdded: true });
  });

  it("turns off the removed and status emails one at a time", async () => {
    const w = await worldWithList();
    for (const kind of ["removed", "status"] as const) {
      const url = new URL(unsubscribeUrl("http://x.test", w.ali, kind));
      await unsubscribe(w.db, w.ali, kind, url.searchParams.get("k")!);
    }
    const { getSessionUser, createSession } = await import("./auth");
    const me = await getSessionUser(w.db, await createSession(w.db, w.ali));
    expect(me).toMatchObject({ remindWeekly: true, notifyAdded: true, notifyRemoved: false, notifyStatus: false });
  });

  it("rejects a forged or mismatched link", async () => {
    const w = await worldWithList();
    const url = new URL(unsubscribeUrl("http://x.test", w.ali, "reminder"));
    const key = url.searchParams.get("k")!;
    await rejectsWith(unsubscribe(w.db, w.ali, "reminder", "forged"), "invalid");
    await rejectsWith(unsubscribe(w.db, w.sara, "reminder", key), "invalid"); // key belongs to Ali
    await rejectsWith(unsubscribe(w.db, w.ali, "added", key), "invalid"); // key is for another switch
    await rejectsWith(unsubscribe(w.db, w.ali, "other", key), "invalid");
  });
});
