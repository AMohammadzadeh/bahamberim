import { createHash } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { issueRecovery } from "../../../scripts/issue-recovery.mjs";
import { config } from "../config";
import { recoveryApprovals, authThrottles, emails, loginCodes, memberships, sessions, users } from "../db/schema";
import { createTestDb } from "../db/test-db";
import { createSession, getSessionUser, requestLoginCode, verifyLoginCode } from "./auth";
import {
  type SignupInput,
  addEmailToAccount,
  loginWithPassword,
  registerWithPassword,
  requestEmailForAccount,
  requestPasswordReset,
  requestSignupCode,
  resetPasswordWithEmailCode,
} from "./credentials";
import { takeAttempt } from "./throttle";
import { createOutboxMailer } from "./mailer";
import { hashPassword } from "./password";
import { sendWeeklyReminders } from "./reminders";
import { createList } from "./lists";
import { addPlace } from "./places";
import { holdSelects } from "./test-helpers";

let db: Awaited<ReturnType<typeof createTestDb>>;
const mailer = () => createOutboxMailer(db, { log: false });
const here = { address: "10.0.0.1" };
const CODE = "12345";

beforeEach(async () => {
  db = await createTestDb();
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

const sara: SignupInput = { username: "Sara_M", name: "سارا", password: "a fine long passphrase", email: "sara@example.com" };

// each sign-up's code request comes from its own address, so the code limits stay out of the way
let codeAddress = 0;
const codeFrom = () => ({ address: `10.8.${Math.floor(codeAddress / 200)}.${codeAddress++ % 200}` });

/** Both sign-up steps with the right code: a username account with a verified email. */
async function signUp(input: SignupInput = sara, context = here) {
  await requestSignupCode(db, mailer(), input, codeFrom());
  return registerWithPassword(db, { ...input, code: CODE }, context);
}

/** An account made before sign-up asked for an email: a username and password, no email. */
async function olderAccount(): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({ username: "sara_m", name: "سارا", passwordHash: await hashPassword(sara.password) })
    .returning({ id: users.id });
  return row.id;
}

describe("password sign-up and sign-in", () => {
  it("release probe fails before changing accounts, sessions, throttle or mail, even when repeated", async () => {
    await signUp();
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

  it("makes no account until the code sent to the email is typed back, then makes it with that email", async () => {
    expect(await requestSignupCode(db, mailer(), { ...sara, email: "Sara@Example.com" }, here)).toBe("sara@example.com");
    expect(await db.select().from(users)).toHaveLength(0);
    const [mail] = await db.select().from(emails);
    expect(mail.to).toBe("sara@example.com");

    await expectCode(registerWithPassword(db, { ...sara, code: "99999" }, here), "wrong_code");
    expect(await db.select().from(users)).toHaveLength(0);

    const created = await registerWithPassword(db, { ...sara, code: CODE }, here);
    expect(created.name).toBe("سارا");
    const [row] = await db.select().from(users).where(eq(users.id, created.id));
    expect(row).toMatchObject({ username: "sara_m", email: "sara@example.com" });
    expect(row.passwordHash).not.toContain(sara.password);

    const again = await loginWithPassword(db, { username: "SARA_M", password: sara.password }, here);
    expect(again.id).toBe(created.id);
    expect(await getSessionUser(db, again.token)).toMatchObject({ username: "sara_m", email: "sara@example.com", name: "سارا" });
  });

  it("does not take a code for one email as proof of another", async () => {
    await requestSignupCode(db, mailer(), { ...sara, email: "other@example.com" }, here);
    await expectCode(registerWithPassword(db, { ...sara, code: CODE }, here), "expired");
    expect(await db.select().from(users)).toHaveLength(0);
  });

  it("refuses an email that already has an account, after its code, and never merges the two", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    const listId = await createList(db, ali.id, { name: "لیست علی" });

    await requestSignupCode(db, mailer(), { ...sara, email: "ali@example.com" }, here);
    await expectCode(registerWithPassword(db, { ...sara, email: "ali@example.com", code: CODE }, here), "conflict");

    const all = await db.select().from(users);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: ali.id, email: "ali@example.com", username: null, passwordHash: null });
    const [list] = await db.query.lists.findMany({ where: (l, { eq: same }) => same(l.id, listId) });
    expect(list.creatorId).toBe(ali.id);
  });

  it("refuses a taken username, a weak password, a missing name and a bad email before sending a code", async () => {
    await signUp();
    const before = (await db.select().from(emails)).length;
    await expectCode(requestSignupCode(db, mailer(), { ...sara, email: "x@example.com" }, here), "conflict");
    await expectCode(requestSignupCode(db, mailer(), { ...sara, username: "other", password: "12345678" }, here), "invalid");
    await expectCode(requestSignupCode(db, mailer(), { ...sara, username: "other", name: "  " }, here), "invalid");
    await expectCode(requestSignupCode(db, mailer(), { ...sara, username: "other", email: "not-an-email" }, here), "invalid");
    expect((await db.select().from(emails)).length).toBe(before);
  });

  it("checks the fields again at step 2: the client is not trusted", async () => {
    await requestSignupCode(db, mailer(), sara, here);
    await expectCode(registerWithPassword(db, { ...sara, password: "12345678", code: CODE }, here), "invalid");
    await expectCode(Reflect.apply(registerWithPassword, undefined, [db, { ...sara, code: 12345 }, here]), "invalid");
    // neither refusal used the code up
    await registerWithPassword(db, { ...sara, code: CODE }, here);
  });

  it("gives the same answer for a wrong password and for an unknown username", async () => {
    await signUp();
    const wrongPassword = await loginWithPassword(db, { username: "sara_m", password: "not the password" }, here).catch((e) => e);
    const unknownUser = await loginWithPassword(db, { username: "nobody_here", password: "not the password" }, here).catch((e) => e);
    expect(wrongPassword.code).toBe("wrong_credentials");
    expect(unknownUser.code).toBe("wrong_credentials");
    expect(unknownUser.message).toBe(wrongPassword.message);
  });

  it("does not let an email-only account be entered with a password", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    await verifyLoginCode(db, "ali@example.com", CODE);
    await expectCode(loginWithPassword(db, { username: "ali@example.com", password: "anything long" }, here), "wrong_credentials");
  });

  it("locks a username for the window after too many attempts, and a right password then still waits", async () => {
    await signUp();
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
      await signUp({ ...sara, username: `user_${i}`, email: `user${i}@example.com` });
    }
    const oneMore = { ...sara, username: "one_more", email: "one.more@example.com" };
    await expectCode(signUp(oneMore), "rate_limited");
    await registerWithPassword(db, { ...oneMore, code: CODE }, { address: "10.0.9.9" });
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

describe("older username accounts that were made without an email", () => {
  it("attaches an email only after the code from that address is entered", async () => {
    const id = await olderAccount();
    await requestEmailForAccount(db, mailer(), id, "Sara@Example.com", here);
    await expectCode(addEmailToAccount(db, id, "sara@example.com", "99999"), "wrong_code");
    const [still] = await db.select().from(users).where(eq(users.id, id));
    expect(still.email).toBeNull();

    expect(await addEmailToAccount(db, id, "sara@example.com", CODE)).toBe("sara@example.com");
    const [row] = await db.select().from(users).where(eq(users.id, id));
    expect(row.email).toBe("sara@example.com");
    expect(row.username).toBe("sara_m");
  });

  it("counts against the same per-address limit as email sign-in", async () => {
    const id = await olderAccount();
    for (let i = 0; i < config.maxCodesPerAddress; i++) {
      await requestLoginCode(db, mailer(), `person${i}@example.com`, here);
    }
    await expectCode(requestEmailForAccount(db, mailer(), id, "sara@example.com", here), "rate_limited");
  });

  it("then signing in by email code reaches the same account and its lists", async () => {
    const id = await olderAccount();
    const listId = await createList(db, id, { name: "با علی" });
    await requestEmailForAccount(db, mailer(), id, "sara@example.com", here);
    await addEmailToAccount(db, id, "sara@example.com", CODE);

    await requestLoginCode(db, mailer(), "sara@example.com", here);
    const viaEmail = await verifyLoginCode(db, "sara@example.com", CODE);
    expect(viaEmail.id).toBe(id);
    expect(viaEmail.isNew).toBe(false);
    const [list] = await db.query.lists.findMany({ where: (l, { eq: same }) => same(l.id, listId) });
    expect(list.creatorId).toBe(id);
  });

  it("never merges with a different account that already uses the email", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    const id = await olderAccount();

    await requestEmailForAccount(db, mailer(), id, "ali@example.com", here);
    await expectCode(addEmailToAccount(db, id, "ali@example.com", CODE), "conflict");

    const [sara2] = await db.select().from(users).where(eq(users.id, id));
    const [ali2] = await db.select().from(users).where(eq(users.id, ali.id));
    expect(sara2.email).toBeNull();
    expect(ali2.username).toBeNull();
    expect(ali2.email).toBe("ali@example.com");
  });

  it("does not attach an email just because it was typed with no code", async () => {
    const id = await olderAccount();
    await expectCode(addEmailToAccount(db, id, "sara@example.com", CODE), "expired");
    const [row] = await db.select().from(users).where(eq(users.id, id));
    expect(row.email).toBeNull();
  });

  it("does not let an account that already has an email change it this way", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    await expectCode(requestEmailForAccount(db, mailer(), ali.id, "other@example.com", here), "conflict");
  });

  it("get no weekly reminder and no place-added email, and nothing breaks", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    const saraId = await olderAccount();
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
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    const saraId = await olderAccount();
    const listId = await createList(db, ali.id, { name: "با سارا" });
    await db.insert(memberships).values({ listId, userId: saraId, role: "member" });
    const before = (await db.select().from(emails)).length;
    await addPlace(db, mailer(), saraId, listId, { name: "پارک" });
    expect((await db.select().from(emails)).length).toBe(before + 1);
  });

  it("cannot reset a password through an email that was typed but never verified", async () => {
    const id = await olderAccount();
    await requestEmailForAccount(db, mailer(), id, "sara@example.com", here);
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(resetPasswordWithEmailCode(db, { email: "sara@example.com", code: CODE, password: "another long passphrase" }), "not_found");
    expect((await loginWithPassword(db, { username: "sara_m", password: sara.password }, here)).id).toBe(id);
  });
});

describe("resetting a forgotten password through the verified email", () => {
  const newPassword = "another long passphrase";
  const assisted = { email: sara.email, code: CODE, password: newPassword, approval: "b".repeat(32) };
  async function approve(userId: string) {
    await db.insert(recoveryApprovals).values({
      userId,
      digest: createHash("sha256").update(assisted.approval + ":" + sara.email).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000),
    });
    await requestPasswordReset(db, mailer(), sara.email, here);
  }

  it("issues only for the matching legacy identity and replaces the previous key", async () => {
    const id = await olderAccount();
    const issue = () => issueRecovery(db.$client, id, sara.username, " Sara@Example.com ");
    await expect(issueRecovery(db.$client, id, "other", sara.email)).rejects.toThrow("Check account");
    const first = await issue();
    const second = await issue();
    await requestPasswordReset(db, mailer(), sara.email, here);
    await expectCode(resetPasswordWithEmailCode(db, { ...assisted, approval: first.key }), "expired");
    expect((await resetPasswordWithEmailCode(db, { ...assisted, approval: second.key })).id).toBe(id);
    await expect(issueRecovery(db.$client, id, sara.username, "other@example.com")).rejects.toThrow("Check account");
  });

  it("requires both proofs, keeps the old identity and retires the approval and sessions", async () => {
    const id = await olderAccount();
    const old = await createSession(db, id);
    const listId = await createList(db, id, { name: "با علی" });
    await approve(id);
    await expectCode(resetPasswordWithEmailCode(db, { ...assisted, code: "00000" }), "wrong_code");
    await expectCode(resetPasswordWithEmailCode(db, { ...assisted, approval: "a".repeat(32) }), "expired");
    const result = await resetPasswordWithEmailCode(db, assisted);
    expect(result.id).toBe(id);
    expect(await getSessionUser(db, old)).toBeNull();
    expect(await getSessionUser(db, result.token)).toMatchObject({ id, email: sara.email });
    expect(await db.select().from(memberships).where(eq(memberships.listId, listId))).toMatchObject([{ userId: id }]);
    await expectCode(loginWithPassword(db, sara, here), "wrong_credentials");
    expect((await loginWithPassword(db, { username: sara.username, password: newPassword }, here)).id).toBe(id);
    expect(await db.select().from(recoveryApprovals)).toHaveLength(0);
    await requestPasswordReset(db, mailer(), sara.email, codeFrom());
    await expectCode(resetPasswordWithEmailCode(db, assisted), "expired");
  });

  it("rejects expired approval and a different verified inbox", async () => {
    const id = await olderAccount();
    await approve(id);
    const email = "other@example.com";
    await requestPasswordReset(db, mailer(), email, codeFrom());
    await expectCode(resetPasswordWithEmailCode(db, { ...assisted, email }), "expired");
    await db.update(recoveryApprovals).set({ expiresAt: new Date(0) });
    await expectCode(resetPasswordWithEmailCode(db, assisted), "expired");
    expect((await db.select().from(users))[0].email).toBeNull();
  });

  it("does not merge an inbox claimed after approval", async () => {
    const id = await olderAccount();
    await approve(id);
    await db.insert(users).values({ email: sara.email });
    await expectCode(resetPasswordWithEmailCode(db, assisted), "conflict");
    expect((await db.select().from(users).where(eq(users.id, id)))[0].email).toBeNull();
  });

  it("cannot replace an email attached after approval", async () => {
    const id = await olderAccount();
    await approve(id);
    await db.update(users).set({ email: "existing@example.com" });
    await expectCode(resetPasswordWithEmailCode(db, assisted), "expired");
  });

  const reset = (password = newPassword, code = CODE, email = "sara@example.com") =>
    resetPasswordWithEmailCode(db, { email, code, password });

  it("sets a new password on the same account with its lists, after the code from that email", async () => {
    const { id } = await signUp();
    const listId = await createList(db, id, { name: "با علی" });
    await requestPasswordReset(db, mailer(), "Sara@Example.com", here);

    const done = await reset();
    expect(done).toMatchObject({ id, name: "سارا" });
    expect(await getSessionUser(db, done.token)).toMatchObject({ id });

    await expectCode(loginWithPassword(db, { username: "sara_m", password: sara.password }, here), "wrong_credentials");
    expect((await loginWithPassword(db, { username: "sara_m", password: newPassword }, here)).id).toBe(id);
    const [list] = await db.query.lists.findMany({ where: (l, { eq: same }) => same(l.id, listId) });
    expect(list.creatorId).toBe(id);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("signs out every earlier session of the account", async () => {
    const { id } = await signUp();
    const old = await createSession(db, id);
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    const done = await reset();
    expect(await getSessionUser(db, old)).toBeNull();
    expect(await getSessionUser(db, done.token)).toMatchObject({ id });
  });

  it("changes nothing with a wrong code, and the code works once", async () => {
    const { id } = await signUp();
    const [before] = await db.select().from(users).where(eq(users.id, id));
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(reset(newPassword, "99999"), "wrong_code");
    const [after] = await db.select().from(users).where(eq(users.id, id));
    expect(after.passwordHash).toBe(before.passwordHash);

    await reset();
    await expectCode(reset("a third passphrase"), "expired");
  });

  it("refuses a weak new password without using up the code", async () => {
    await signUp();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(reset("12345678"), "invalid");
    await reset();
  });

  it("refuses the username as the password only after the code, and the same code then works", async () => {
    const long = { ...sara, username: "sara_long_name", email: "long@example.com" };
    const { id } = await signUp(long);
    await requestPasswordReset(db, mailer(), long.email, here);

    // before the code is checked nothing about the account is told: a wrong code says only that
    await expectCode(reset("sara_long_name", "99999", long.email), "wrong_code");
    // with the right code the username rule refuses, and the code is not used up
    await expectCode(reset("sara_long_name", CODE, long.email), "invalid");
    const codes = await db.select().from(loginCodes).where(eq(loginCodes.email, long.email)).orderBy(desc(loginCodes.createdAt));
    expect(codes[0].usedAt).toBeNull(); // the reset code; the older one was used at sign-up

    const done = await reset(newPassword, CODE, long.email);
    expect(done.id).toBe(id);
    await loginWithPassword(db, { username: "sara_long_name", password: newPassword }, here);
  });

  it("never creates an account or gives a password to an email-only account", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const ali = await verifyLoginCode(db, "ali@example.com", CODE);
    await requestPasswordReset(db, mailer(), "ali@example.com", here);
    await expectCode(reset(newPassword, CODE, "ali@example.com"), "not_found");
    const [row] = await db.select().from(users).where(eq(users.id, ali.id));
    expect(row.passwordHash).toBeNull();

    await requestPasswordReset(db, mailer(), "nobody@example.com", here);
    await expectCode(reset(newPassword, CODE, "nobody@example.com"), "not_found");
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("sends the same code mail whether or not the email has an account", async () => {
    await signUp();
    const before = (await db.select().from(emails)).length;
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await requestPasswordReset(db, mailer(), "nobody@example.com", here);
    const sent = (await db.select().from(emails)).slice(before);
    expect(sent.map((m) => m.to)).toEqual(["sara@example.com", "nobody@example.com"]);
    expect(sent[0].subject).toBe(sent[1].subject);
  });

  it("lifts the username lock so the new password works at once", async () => {
    await signUp();
    for (let i = 0; i < config.passwordAttemptsPerUsername; i++) {
      await loginWithPassword(db, { username: "sara_m", password: "a wrong guess" }, here).catch(() => {});
    }
    await expectCode(loginWithPassword(db, { username: "sara_m", password: sara.password }, here), "rate_limited");
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await reset();
    await loginWithPassword(db, { username: "sara_m", password: newPassword }, here);
  });

  it("rejects input that is not text before touching anything", async () => {
    await signUp();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    await expectCode(Reflect.apply(resetPasswordWithEmailCode, undefined, [db, { email: "sara@example.com", code: 12345, password: newPassword }]), "invalid");
    await reset();
  });
});

describe("requests that run at the same time", () => {
  const newPassword = "another long passphrase";

  it("lets only one of two resets with the same code through, even when both read it before either uses it", async () => {
    const { id } = await signUp();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    const gate = holdSelects(db, loginCodes, 2);
    void gate.allHeld.then(gate.release);

    const results = await Promise.allSettled([
      resetPasswordWithEmailCode(gate.db, { email: "sara@example.com", code: CODE, password: newPassword }),
      resetPasswordWithEmailCode(gate.db, { email: "sara@example.com", code: CODE, password: "a different passphrase" }),
    ]);
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toMatchObject({ code: "expired" });

    const winner = results[0].status === "fulfilled" ? newPassword : "a different passphrase";
    expect((await loginWithPassword(db, { username: "sara_m", password: winner }, here)).id).toBe(id);
    expect(await db.select().from(sessions).where(eq(sessions.userId, id))).toHaveLength(2);
  });

  it("lets only one of two email sign-ins with the same code through", async () => {
    // an existing account, so a second sign-in would not be stopped by the unique email index
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    await verifyLoginCode(db, "ali@example.com", CODE);
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const gate = holdSelects(db, loginCodes, 2);
    void gate.allHeld.then(gate.release);
    const results = await Promise.allSettled([
      verifyLoginCode(gate.db, "ali@example.com", CODE),
      verifyLoginCode(gate.db, "ali@example.com", CODE),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("counts every guess when many arrive together: no more than the limit are checked", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const tries = config.maxCodeAttempts + 3;
    const gate = holdSelects(db, loginCodes, tries);
    void gate.allHeld.then(gate.release);
    const guesses = Array.from({ length: tries }, (_, i) => String(10000 + i));
    const results = await Promise.allSettled(guesses.map((g) => verifyLoginCode(gate.db, "ali@example.com", g)));
    const reasons = results.map((r) => (r.status === "rejected" ? (r.reason as { code: string }).code : "ok"));
    expect(reasons.filter((c) => c === "rate_limited")).toHaveLength(3);
    expect(reasons.filter((c) => c === "wrong_code")).toHaveLength(config.maxCodeAttempts);
    const [row] = await db.select().from(loginCodes);
    expect(row.attempts).toBe(config.maxCodeAttempts);
  });

  it("does not let a login that checked the old password add a session after a reset", async () => {
    const { id } = await signUp();
    await requestPasswordReset(db, mailer(), "sara@example.com", here);
    // the login reads the account (with the old password's hash) and is held there
    const gate = holdSelects(db, users, 1);
    const login = loginWithPassword(gate.db, { username: "sara_m", password: sara.password }, here);
    const outcome = login.then(
      () => "signed in",
      (e: { code?: string }) => e.code,
    );
    await gate.allHeld;

    // the reset runs to the end while the login is in flight
    const done = await resetPasswordWithEmailCode(db, { email: "sara@example.com", code: CODE, password: newPassword });
    gate.release();

    expect(await outcome).toBe("wrong_credentials");
    const left = await db.select().from(sessions).where(eq(sessions.userId, id));
    expect(left).toHaveLength(1);
    expect(await getSessionUser(db, done.token)).toMatchObject({ id });
  });
});
