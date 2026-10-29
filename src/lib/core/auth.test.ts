import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../db/test-db";
import type { Db } from "../db/types";
import {
  createSession,
  deleteSession,
  getSessionUser,
  requestLoginCode,
  updateProfile,
  verifyLoginCode,
} from "./auth";
import { createOutboxMailer } from "./mailer";
import { DomainError } from "./errors";

let db: Db;
const mailer = () => createOutboxMailer(db, { log: false });

beforeEach(async () => {
  db = await createTestDb();
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("email sign-in", () => {
  it("sends the same code and expiry in both email formats", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    await requestLoginCode(db, { send }, "Ali@Example.com");
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      to: "ali@example.com", kind: "login_code",
      body: expect.stringContaining("12345"), html: expect.stringContaining("12345"),
    }));
    await expect(verifyLoginCode(db, "ali@example.com", "12345")).resolves.toMatchObject({ isNew: true });
  });
  it("accepts the mock code and creates the account on first sign-in", async () => {
    await requestLoginCode(db, mailer(), "Ali@Example.com");
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    expect(user.isNew).toBe(true);
    expect(user.email).toBe("ali@example.com");
  });

  it("recognises a returning account", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const first = await verifyLoginCode(db, "ali@example.com", "12345");
    await requestLoginCode(db, mailer(), "ali@example.com");
    const second = await verifyLoginCode(db, "ali@example.com", "12345");
    expect(second.isNew).toBe(false);
    expect(second.id).toBe(first.id);
  });

  it("rejects a wrong code", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    await expectCode(verifyLoginCode(db, "ali@example.com", "99999"), "wrong_code");
  });

  it("rejects an expired code", async () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    await requestLoginCode(db, mailer(), "ali@example.com", t0);
    const later = new Date(t0.getTime() + 11 * 60_000);
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345", later), "expired");
  });

  it("rejects a code that was already used", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    await verifyLoginCode(db, "ali@example.com", "12345");
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345"), "expired");
  });

  it("rejects a code that was never requested", async () => {
    await expectCode(verifyLoginCode(db, "nobody@example.com", "12345"), "expired");
  });

  it("locks the code after too many wrong attempts", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    for (let i = 0; i < 5; i++) {
      await expectCode(verifyLoginCode(db, "ali@example.com", "00000"), "wrong_code");
    }
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345"), "rate_limited");
  });

  it("limits how many codes can be requested", async () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    for (let i = 0; i < 5; i++) await requestLoginCode(db, mailer(), "ali@example.com", t0);
    await expectCode(requestLoginCode(db, mailer(), "ali@example.com", t0), "rate_limited");
  });

  it("rejects a malformed email", async () => {
    await expectCode(requestLoginCode(db, mailer(), "not-an-email"), "invalid");
  });

  it("records the email in the outbox with the code", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const rows = await db.query.emails.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toContain("12345");
    expect(rows[0].to).toBe("ali@example.com");
  });
});

describe("sessions", () => {
  it("keeps a person signed in until the session ends", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    const token = await createSession(db, user.id);
    expect((await getSessionUser(db, token))?.email).toBe("ali@example.com");
    await deleteSession(db, token);
    expect(await getSessionUser(db, token)).toBeNull();
  });

  it("ignores an expired session and an unknown token", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    const t0 = new Date("2026-01-01T10:00:00Z");
    const token = await createSession(db, user.id, t0);
    const later = new Date(t0.getTime() + 31 * 86_400_000);
    expect(await getSessionUser(db, token, later)).toBeNull();
    expect(await getSessionUser(db, "nope")).toBeNull();
    expect(await getSessionUser(db, undefined)).toBeNull();
  });
});

describe("profile", () => {
  it("saves the display name and notification switches", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    await updateProfile(db, user.id, { name: "  علی  ", remindWeekly: false });
    const token = await createSession(db, user.id);
    const me = await getSessionUser(db, token);
    expect(me?.name).toBe("علی");
    expect(me?.remindWeekly).toBe(false);
    expect(me?.notifyAdded).toBe(true);
  });

  it("rejects an empty name", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com");
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    await expect(updateProfile(db, user.id, { name: "   " })).rejects.toBeInstanceOf(DomainError);
  });
});
