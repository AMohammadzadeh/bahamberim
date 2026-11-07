import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { config } from "../config";
import { authThrottles, emails, memberships, sessions, users } from "../db/schema";
import { createTestDb } from "../db/test-db";
import type { Db } from "../db/types";
import { createSession, getSessionUser, requestLoginCode, verifyLoginCode } from "./auth";
import {
  addEmailToAccount,
  loginWithPassword,
  registerWithPassword,
  requestEmailForAccount,
  requestPasswordReset,
  resetPasswordWithEmailCode,
} from "./credentials";
import { takeAttempt } from "./throttle";
import { createOutboxMailer } from "./mailer";
import { sendWeeklyReminders } from "./reminders";
import { createList } from "./lists";
import { addPlace } from "./places";

let db: Db;
const mailer = () => createOutboxMailer(db, { log: false });
const here = { address: "10.0.0.1" };

beforeEach(async () => {
  db = await createTestDb();
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

const sara = { username: "Sara_M", name: "سارا", password: "a fine long passphrase" };

describe("password sign-up and sign-in", () => {
  it("release probe fails before changing accounts, sessions, throttle or mail, even when repeated", async () => {
    await registerWithPassword(db, sara, here);
    const snapshot = async () => Promise.all([
      db.select().from(users), db.select().from(sessions),
      db.select().from(authThrottles), db.select().from(emails),
    ]);
    const before = await snapshot();
    for (let i = 0; i < 2; i++) {
      // Deliberately malformed external input: the deployed verifier sends exactly this shape.
      await expect(Reflect.apply(loginWithPassword, undefined, [db, { username: 115, password: "probe-passphrase-115" }, here]))
        .rejects.toThrow(/normalize/);
      expect(await snapshot()).toEqual(before);
    }
  });
  it("creates an account without an email and lets the person sign in with the same name", async () => {
    const created = await registerWithPassword(db, sara, here);
    expect(created.name).toBe("سارا");
    const [row] = await db.select().from(users).where(eq(users.id, created.id));
    expect(row.username).toBe("sara_m");
    expect(row.email).toBeNull();
    expect(row.passwordHash).not.toContain(sara.password);

    const again = await loginWithPassword(db, { username: "SARA_M", password: sara.password }, here);
    expect(again.id).toBe(created.id);
  });

  it("starts a session whose user has a username and no email", async () => {
    const created = await registerWithPassword(db, sara, here);
    const user = await getSessionUser(db, await createSession(db, created.id));
    expect(user).toMatchObject({ username: "sara_m", email: null, name: "سارا" });
  });

  it("refuses a taken username, a weak password and a missing name", async () => {
    await registerWithPassword(db, sara, here);
    await expectCode(registerWithPassword(db, { ...sara, username: "sara_m" }, here), "conflict");
    await expectCode(registerWithPassword(db, { ...sara, username: "other", password: "12345678" }, here), "invalid");
    await expectCode(registerWithPassword(db, { ...sara, username: "other", name: "  " }, here), "invalid");
  });

  it("gives the same answer for a wrong password and for an unknown username", async () => {
    await registerWithPassword(db, sara, here);
    const wrongPassword = await loginWithPassword(db, { username: "sara_m", password: "not the password" }, here).catch((e) => e);
    const unknownUser = await loginWithPassword(db, { username: "nobody_here", password: "not the password" }, here).catch((e) => e);
    expect(wrongPassword.code).toBe("wrong_credentials");
    expect(unknownUser.code).toBe("wrong_credentials");
    expect(unknownUser.message).toBe(wrongPassword.message);
  });

  it("does not let an email-only account be entered with a password", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    await verifyLoginCode(db, "ali@example.com", "12345");
    await expectCode(loginWithPassword(db, { username: "ali@example.com", password: "anything long" }, here), "wrong_credentials");
  });

  it("locks a username for the window after too many attempts, and a right password then still waits", async () => {
    await registerWithPassword(db, sara, here);
    for (let i = 0; i < config.passwordAttemptsPerUsername; i++) {
      await expectCode(loginWithPassword(db, { username: "sara_m", password: "wrong wrong" }, { address: `10.0.1.${i}` }), "wrong_credentials");
    }
    await expectCode(loginWithPassword(db, { username: "sara_m", password: sara.password }, { address: "10.0.2.1" }), "rate_limited");

    // the window passes
    const later = new Date(Date.now() + (config.passwordAttemptWindowMinutes + 1) * 60_000);
    const ok = await loginWithPassword(db, { username: "sara_m", password: sara.password }, { address: "10.0.2.1", now: later });
    expect(ok.name).toBe("سارا");
  });

  it("limits sign-ups from one address", async () => {
    for (let i = 0; i < config.passwordSignupsPerAddress; i++) {
      await registerWithPassword(db, { ...sara, username: `user_${i}` }, here);
    }
    await expectCode(registerWithPassword(db, { ...sara, username: "one_more" }, here), "rate_limited");
    await registerWithPassword(db, { ...sara, username: "one_more" }, { address: "10.0.9.9" });
  });

  it("counts attempts in a fixed window and starts a new one after it", async () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    expect(await takeAttempt(db, "k", 2, t0)).toBe(true);
    expect(await takeAttempt(db, "k", 2, t0)).toBe(true);
    expect(await takeAttempt(db, "k", 2, t0)).toBe(false);
    const t1 = new Date(t0.getTime() + (config.passwordAttemptWindowMinutes + 1) * 60_000);
    expect(await takeAttempt(db, "k", 2, t1)).toBe(true);
    const [row] = await db.select().from(authThrottles).where(eq(authThrottles.key, "k"));
    expect(row.count).toBe(1);
  });
});

describe("keeping a username account when an email becomes available", () => {
  async function saraWithSession() {
    const created = await registerWithPassword(db, sara, here);
    return created.id;
  }

  it("attaches an email only after the code from that address is entered", async () => {
    const id = await saraWithSession();
    await requestEmailForAccount(db, mailer(), id, "Sara@Example.com", here);
    await expectCode(addEmailToAccount(db, id, "sara@example.com", "99999"), "wrong_code");
    const [still] = await db.select().from(users).where(eq(users.id, id));
    expect(still.email).toBeNull();

    expect(await addEmailToAccount(db, id, "sara@example.com", "12345")).toBe("sara@example.com");
    const [row] = await db.select().from(users).where(eq(users.id, id));
    expect(row.email).toBe("sara@example.com");
    expect(row.username).toBe("sara_m");
  });

  it("counts against the same per-address limit as email sign-in", async () => {
    const id = await saraWithSession();
    for (let i = 0; i < config.maxCodesPerAddress; i++) {
      await requestLoginCode(db, mailer(), `person${i}@example.com`, here);
    }
    await expectCode(requestEmailForAccount(db, mailer(), id, "sara@example.com", here), "rate_limited");
  });

  it("then signing in by email code reaches the same account and its lists", async () => {
    const id = await saraWithSession();
    const listId = await createList(db, id, { name: "با علی" });
    await requestEmailForAccount(db, mailer(), id, "sara@example.com", here);
    await addEmailToAccount(db, id, "sara@example.com", "12345");

    await requestLoginCode(db, mailer(), "sara@example.com", here);
    const viaEmail = await verifyLoginCode(db, "sara@example.com", "12345");
    expect(viaEmail.id).toBe(id);
    expect(viaEmail.isNew).toBe(false);
    const [list] = await db.query.lists.findMany({ where: (l, { eq: same }) => same(l.id, listId) });
    expect(list.creatorId).toBe(id);
  });

  it("never merges with a different account that already uses the email", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", "12345");
    const id = await saraWithSession();

    await requestEmailForAccount(db, mailer(), id, "ali@example.com", here);
    await expectCode(addEmailToAccount(db, id, "ali@example.com", "12345"), "conflict");

    const [sara2] = await db.select().from(users).where(eq(users.id, id));
    const [ali2] = await db.select().from(users).where(eq(users.id, ali.id));
    expect(sara2.email).toBeNull();
    expect(ali2.username).toBeNull();
    expect(ali2.email).toBe("ali@example.com");
  });

  it("does not attach an email just because it was typed with no code", async () => {
    const id = await saraWithSession();
    await expectCode(addEmailToAccount(db, id, "sara@example.com", "12345"), "expired");
    const [row] = await db.select().from(users).where(eq(users.id, id));
    expect(row.email).toBeNull();
  });

  it("does not let an account that already has an email change it this way", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", "12345");
    await expectCode(requestEmailForAccount(db, mailer(), ali.id, "other@example.com", here), "conflict");
  });
});

describe("accounts without an email", () => {
  it("get no weekly reminder and no place-added email, and nothing breaks", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", "12345");
    const saraId = (await registerWithPassword(db, sara, here)).id;
    const listId = await createList(db, ali.id, { name: "با سارا" });
    await db.insert(memberships).values({ listId, userId: saraId, role: "member" });
    const before = (await db.select().from(emails)).length;

    await addPlace(db, mailer(), ali.id, listId, { name: "کافه" });
    expect((await db.select().from(emails)).length).toBe(before); // Sara has no email to send to

    expect(await sendWeeklyReminders(db, mailer())).toEqual({ sent: 1, failed: 0 }); // only Ali gets one
    const sent = await db.select().from(emails);
    expect(sent.every((m) => m.to.length > 0)).toBe(true);
  });

  it("do send place-added emails to the member who has one when they add a place", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", "12345");
    const saraId = (await registerWithPassword(db, sara, here)).id;
    const listId = await createList(db, ali.id, { name: "با سارا" });
    await db.insert(memberships).values({ listId, userId: saraId, role: "member" });
    const before = (await db.select().from(emails)).length;
    await addPlace(db, mailer(), saraId, listId, { name: "پارک" });
    expect((await db.select().from(emails)).length).toBe(before + 1);
  });
});

describe("resetting a forgotten password through the verified email", () => {
  const newPassword = "another long passphrase";

  async function saraWithEmail() {
    const id = (await registerWithPassword(db, sara, here)).id;
    await requestEmailForAccount(db, mailer(), id, "sara@example.com", here);
    await addEmailToAccount(db, id, "sara@example.com", "12345");
    return id;
  }

  it("sets a new password on the same account with its lists, after the code from that email", async () => {
    const id = await saraWithEmail();
    const listId = await createList(db, id, { name: "با علی" });
    await requestPasswordReset(db, mailer(), "Sara@Example.com", here);

    const reset = await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
    expect(reset).toEqual({ id, name: "سارا" });

    await expectCode(loginWithPassword(db, { username: "sara_m", password: sara.password }, here), "wrong_credentials");
    expect((await loginWithPassword(db, { username: "sara_m", password: newPassword }, here)).id).toBe(id);
    const [list] = await db.query.lists.findMany({ where: (l, { eq: same }) => same(l.id, listId) });
    expect(list.creatorId).toBe(id);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("signs out every earlier session of the account", async () => {
    const id = await saraWithEmail();
    const old = await createSession(db, id);
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
    expect(await getSessionUser(db, old)).toBeNull();
  });

  it("changes nothing with a wrong code, and the code works once", async () => {
    const id = await saraWithEmail();
    const [before] = await db.select().from(users).where(eq(users.id, id));
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "99999", password: newPassword }), "wrong_code");
    const [after] = await db.select().from(users).where(eq(users.id, id));
    expect(after.passwordHash).toBe(before.passwordHash);

    await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
    await expectCode(
      resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: "a third passphrase" }),
      "expired",
    );
  });

  it("refuses a weak new password without using up the code", async () => {
    await saraWithEmail();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: "12345678" }), "invalid");
    await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
  });

  it("never creates an account or gives a password to an email-only account", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", "12345");
    await requestPasswordReset(db, mailer(), "ali@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "ali@example.com", code: "12345", password: newPassword }), "not_found");
    const [row] = await db.select().from(users).where(eq(users.id, ali.id));
    expect(row.passwordHash).toBeNull();

    await requestPasswordReset(db, mailer(), "nobody@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "nobody@example.com", code: "12345", password: newPassword }), "not_found");
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("cannot reach a username account through an email it never verified", async () => {
    const id = (await registerWithPassword(db, sara, here)).id;
    // the address was typed but its code never entered, so it is not on the account
    await requestEmailForAccount(db, mailer(), id, "sara@example.com", here);
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword }), "not_found");
    expect((await loginWithPassword(db, { username: "sara_m", password: sara.password }, here)).id).toBe(id);
  });

  it("sends the same code mail whether or not the email has an account", async () => {
    await saraWithEmail();
    const before = (await db.select().from(emails)).length;
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await requestPasswordReset(db, mailer(), "nobody@example.com", here);
    const sent = (await db.select().from(emails)).slice(before);
    expect(sent.map((m) => m.to)).toEqual(["sara@example.com", "nobody@example.com"]);
    expect(sent[0].subject).toBe(sent[1].subject);
  });

  it("lifts the username lock so the new password works at once", async () => {
    await saraWithEmail();
    for (let i = 0; i < config.passwordAttemptsPerUsername; i++) {
      await loginWithPassword(db, { username: "sara_m", password: "a wrong guess" }, here).catch(() => {});
    }
    await expectCode(loginWithPassword(db, { username: "sara_m", password: sara.password }, here), "rate_limited");
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
    await loginWithPassword(db, { username: "sara_m", password: newPassword }, here);
  });

  it("rejects input that is not text before touching anything", async () => {
    await saraWithEmail();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(Reflect.apply(resetPasswordWithEmailCode, undefined, [db, { email: "sara@example.com", code: 12345, password: newPassword }]), "invalid");
    await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: "12345", password: newPassword });
  });
});
