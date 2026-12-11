import { sql } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { users, emails } from "../db/schema";
import type { Db } from "../db/types";
import { DomainError } from "./errors";
import { updateProfile } from "./auth";
import { acceptInvite, ensureInvite } from "./invites";
import { createList } from "./lists";
import { getWantState, setWant } from "./wants";
import { addPlace } from "./places";
import { sendWeeklyReminders } from "./reminders";
import { unsubscribe, unsubscribeUrl } from "./unsubscribe";
import { markVisited } from "./visits";
import { withLegacyPriority, worldWithList } from "./test-helpers";

const DAY = 86_400_000;
const t0 = new Date("2026-02-01T09:00:00Z");

async function rejectsWith(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

const activate = (db: Db) => db.execute(sql`select * from activate_member_wants()`);
const choose = async (db: Db, actor: string, placeId: string, level: "none" | "ordinary" | "strong") =>
  setWant(db, actor, placeId, { ...await getWantState(db, actor, placeId), level, streamId: crypto.randomUUID(), sequence: 1 });
const at = (n: number) => new Date(`2026-01-0${n}T10:00:00Z`);
/** The suggested names, in the order the email lists them. */
async function suggested(db: Db, to: string) {
  const mail = (await db.query.emails.findMany()).find((m) => m.to === to && m.kind === "weekly_reminder");
  return [...(mail?.body ?? "").matchAll(/•\s*([^\n(]+?)\s*(?:\(|\n|$)/g)].map((m) => m[1].trim());
}
async function withSara() {
  const w = await worldWithList();
  const { token } = await ensureInvite(w.db, w.ali, w.listId);
  await acceptInvite(w.db, w.sara, token);
  return w;
}

describe("weekly reminder ranking (#240 product ruling)", () => {
  it("puts a place everyone wants ahead of newer ones; a stale legacy priority changes nothing", async () => {
    const w = await withSara();
    const agreed = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "توافق" }, at(1));
    const legacy = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "قدیمی‌مهم" }, at(2));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "تازه" }, at(3));
    await activate(w.db); // each place: Ali's imported «بریم»
    await choose(w.db, w.sara, agreed.id, "ordinary");
    await withLegacyPriority(w.db, legacy, "high"); // what the dead column may still say
    await w.db.delete(emails);
    await sendWeeklyReminders(w.db, w.mailer, t0);
    expect(await suggested(w.db, "ali@example.com")).toEqual(["توافق", "تازه", "قدیمی‌مهم"]);
  });

  it("ranks «حتماً بریم» by its weight; on a one-member list a plain «بریم» gives no advantage, as on the list", async () => {
    const w = await worldWithList(); // Ali alone
    const strong = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "حتماً" }, at(1));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "معمولی" }, at(2));
    const none = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "هیچ" }, at(3));
    await activate(w.db);
    await choose(w.db, w.ali, strong.id, "strong");
    await choose(w.db, w.ali, none.id, "none");
    await sendWeeklyReminders(w.db, w.mailer, t0);
    expect(await suggested(w.db, "ali@example.com")).toEqual(["حتماً", "هیچ", "معمولی"]);
  });

  it("compares places across all the member's lists with no per-list quota", async () => {
    const w = await withSara();
    const solo = await createList(w.db, w.ali, { name: "تنها" });
    const pairOld = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "هر دو" }, at(1));
    const soloStrong = await addPlace(w.db, w.mailer, w.ali, solo, { name: "تنها حتماً" }, at(2));
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "یک نفر" }, at(3));
    const pairAgain = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "هر دو باز" }, at(4));
    await addPlace(w.db, w.mailer, w.ali, solo, { name: "تنها تازه" }, at(5));
    await activate(w.db);
    await choose(w.db, w.sara, pairOld.id, "ordinary");
    await choose(w.db, w.sara, pairAgain.id, "ordinary");
    await choose(w.db, w.ali, soloStrong.id, "strong");
    await sendWeeklyReminders(w.db, w.mailer, t0);
    // both agreed places of one list, then the other list's strong place; the limit stays three
    expect(await suggested(w.db, "ali@example.com")).toEqual(["هر دو باز", "هر دو", "تنها حتماً"]);
  });

  it("before wants are active (or while paused) every place ties: newest first, legacy priority ignored", async () => {
    const w = await worldWithList();
    for (const [name, n, priority] of [["الف", 1, "high"], ["ب", 2, "low"], ["ج", 3, "normal"], ["د", 4, "high"]] as const) {
      await withLegacyPriority(w.db, await addPlace(w.db, w.mailer, w.ali, w.listId, { name }, at(n)), priority);
    }
    await sendWeeklyReminders(w.db, w.mailer, t0);
    expect(await suggested(w.db, "ali@example.com")).toEqual(["د", "ج", "ب"]);
  });
});

describe("weekly reminder", () => {
  it("suggests a few waiting places and links to turning it off", async () => {
    const w = await worldWithList();
    const send = vi.spyOn(w.mailer, "send");
    for (const name of ["الف", "ب", "ج", "د", "ه"]) await addPlace(w.db, w.mailer, w.ali, w.listId, { name });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 1, failed: 0 });
    const [mail] = await w.db.query.emails.findMany();
    expect(mail).toMatchObject({ to: "ali@example.com", kind: "weekly_reminder" });
    expect(mail.body.split("•").length - 1).toBe(3);
    expect(mail.body).toContain("/unsubscribe?");
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      kind: "weekly_reminder",
      html: expect.stringContaining("خاموش کردن یادآوری هفتگی"),
    }));
  });

  it("a repeatedly rejected recipient cannot starve later members across daily runs", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await acceptInvite(w.db, w.eve, token);
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await w.db.delete(emails);
    let rejected: string | undefined;
    const attempts: string[] = [];
    const mailer = { send: async (mail: Parameters<typeof w.mailer.send>[0]) => {
      rejected ??= mail.to;
      attempts.push(mail.to);
      if (mail.to === rejected) throw new Error(`SMTP rejected ${mail.to}: private provider details`);
      await w.mailer.send(mail);
    } };

    for (let day = 0; day < 8; day++) {
      attempts.length = 0;
      await expect(sendWeeklyReminders(w.db, mailer, new Date(t0.getTime() + day * DAY)))
        .resolves.toEqual({ sent: day === 0 || day === 7 ? 2 : 0, failed: day === 0 || day === 7 ? 1 : 0 });
      expect(attempts).toHaveLength(day === 0 || day === 7 ? 3 : 0);
    }
    const members = await w.db.select().from(users);
    expect(members.find((user) => user.email === rejected)?.lastReminderAt).toEqual(new Date(t0.getTime() + 7 * DAY));
    for (const member of members.filter((user) => user.email !== rejected)) {
      expect(member.lastReminderAt).toEqual(new Date(t0.getTime() + 7 * DAY));
    }
    expect(await w.db.query.emails.findMany()).toHaveLength(4);
  });

  it("keeps successful delivery recorded and leaves capped recipients due", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    let delivered: string | undefined;
    const mailer = { send: async (mail: Parameters<typeof w.mailer.send>[0]) => {
      if (delivered) throw new DomainError("rate_limited", "Test notification cap");
      delivered = mail.to;
      await w.mailer.send(mail);
    } };
    await expect(sendWeeklyReminders(w.db, mailer, t0))
      .resolves.toEqual({ sent: 1, failed: 1 });
    const members = await w.db.select().from(users);
    expect(members.find((user) => user.email === delivered)?.lastReminderAt).toEqual(t0);
    expect(members.find((user) => user.email !== delivered && user.id !== w.eve)?.lastReminderAt).toBeNull();
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 1, failed: 0 });
  });

  it("simultaneous callers with stale candidate reads claim each recipient only once", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    const results = await Promise.all([
      sendWeeklyReminders(w.db, w.mailer, t0),
      sendWeeklyReminders(w.db, w.mailer, t0),
    ]);
    expect(results.map((result) => result.sent).sort()).toEqual([0, 1]);
    expect(await w.db.query.emails.findMany()).toHaveLength(1);
  });

  it("overlapping callers cannot deliver the same weekly reminder twice", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const mailer = { send: async (mail: Parameters<typeof w.mailer.send>[0]) => {
      started.resolve();
      await release.promise;
      await w.mailer.send(mail);
    } };
    const first = sendWeeklyReminders(w.db, mailer, t0);
    await started.promise;
    try {
      expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 0, failed: 0 });
    } finally {
      release.resolve();
      await first;
    }
  });

  it("sends nothing to people with nothing waiting", async () => {
    const w = await worldWithList();
    const place = await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await markVisited(w.db, w.ali, place.id, { visitedOn: "2026-01-01" });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 0, failed: 0 });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 0, failed: 0 });
  });

  it("sends once a week at most", async () => {
    const w = await worldWithList();
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 1, failed: 0 });
    expect(await sendWeeklyReminders(w.db, w.mailer, new Date(t0.getTime() + 2 * DAY))).toEqual({ sent: 0, failed: 0 });
    expect(await sendWeeklyReminders(w.db, w.mailer, new Date(t0.getTime() + 7 * DAY))).toEqual({ sent: 1, failed: 0 });
  });

  it("respects the switch and reaches every member", async () => {
    const w = await worldWithList();
    const { token } = await ensureInvite(w.db, w.ali, w.listId);
    await acceptInvite(w.db, w.sara, token);
    await addPlace(w.db, w.mailer, w.ali, w.listId, { name: "الف" });
    await w.db.delete((await import("../db/schema")).emails);
    await updateProfile(w.db, w.sara, { remindWeekly: false });
    expect(await sendWeeklyReminders(w.db, w.mailer, t0)).toEqual({ sent: 1, failed: 0 });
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
    // an email link never reaches the phone switches
    expect(me).toMatchObject({ pushAdded: true, pushRemoved: true, pushStatus: true });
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
