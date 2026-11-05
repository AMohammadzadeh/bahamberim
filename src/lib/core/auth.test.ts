import { beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../config";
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
const here = { address: "10.0.0.1" };

beforeEach(async () => {
  db = await createTestDb();
});

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("email sign-in", () => {
  it("sends the same code and expiry in both email formats", async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    await requestLoginCode(db, { send }, "Ali@Example.com", here);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      to: "ali@example.com", kind: "login_code",
      body: expect.stringContaining("12345"), html: expect.stringContaining("12345"),
    }));
    await expect(verifyLoginCode(db, "ali@example.com", "12345")).resolves.toMatchObject({ isNew: true });
  });
  it("accepts the mock code and creates the account on first sign-in", async () => {
    await requestLoginCode(db, mailer(), "Ali@Example.com", here);
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    expect(user.isNew).toBe(true);
    expect(user.email).toBe("ali@example.com");
  });

  it("recognises a returning account", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const first = await verifyLoginCode(db, "ali@example.com", "12345");
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const second = await verifyLoginCode(db, "ali@example.com", "12345");
    expect(second.isNew).toBe(false);
    expect(second.id).toBe(first.id);
  });

  it("rejects a wrong code", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    await expectCode(verifyLoginCode(db, "ali@example.com", "99999"), "wrong_code");
  });

  it("rejects an expired code", async () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    await requestLoginCode(db, mailer(), "ali@example.com", { ...here, now: t0 });
    const later = new Date(t0.getTime() + 11 * 60_000);
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345", later), "expired");
  });

  it("rejects a code that was already used", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    await verifyLoginCode(db, "ali@example.com", "12345");
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345"), "expired");
  });

  it("rejects a code that was never requested", async () => {
    await expectCode(verifyLoginCode(db, "nobody@example.com", "12345"), "expired");
  });

  it("locks the code after too many wrong attempts", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    for (let i = 0; i < 5; i++) {
      await expectCode(verifyLoginCode(db, "ali@example.com", "00000"), "wrong_code");
    }
    await expectCode(verifyLoginCode(db, "ali@example.com", "12345"), "rate_limited");
  });

  it("limits how many codes can be requested", async () => {
    const t0 = new Date("2026-01-01T10:00:00Z");
    for (let i = 0; i < 5; i++) await requestLoginCode(db, mailer(), "ali@example.com", { ...here, now: t0 });
    await expectCode(requestLoginCode(db, mailer(), "ali@example.com", { ...here, now: t0 }), "rate_limited");
  });

  it("rejects a malformed email", async () => {
    await expectCode(requestLoginCode(db, mailer(), "not-an-email", here), "invalid");
  });

  it("records the email in the outbox with the code", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const rows = await db.query.emails.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toContain("12345");
    expect(rows[0].to).toBe("ali@example.com");
  });
});

describe("sessions", () => {
  it("keeps a person signed in until the session ends", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    const token = await createSession(db, user.id);
    expect((await getSessionUser(db, token))?.email).toBe("ali@example.com");
    await deleteSession(db, token);
    expect(await getSessionUser(db, token)).toBeNull();
  });

  it("ignores an expired session and an unknown token", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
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
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    await updateProfile(db, user.id, { name: "  علی  ", remindWeekly: false });
    const token = await createSession(db, user.id);
    const me = await getSessionUser(db, token);
    expect(me?.name).toBe("علی");
    expect(me?.remindWeekly).toBe(false);
    expect(me?.notifyAdded).toBe(true);
  });

  it("saves the phone switches and refuses switches that are not on/off", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    await updateProfile(db, user.id, { pushAdded: false, pushRemoved: false, pushStatus: false });
    const me = await getSessionUser(db, await createSession(db, user.id));
    expect(me).toMatchObject({ pushAdded: false, pushRemoved: false, pushStatus: false, notifyAdded: true });
    await expect(updateProfile(db, user.id, { pushAdded: "no" } as never)).rejects.toBeInstanceOf(DomainError);
    await expect(updateProfile(db, user.id, { email: "x@example.com" } as never)).rejects.toBeInstanceOf(DomainError);
  });

  it("rejects an empty name", async () => {
    await requestLoginCode(db, mailer(), "ali@example.com", here);
    const user = await verifyLoginCode(db, "ali@example.com", "12345");
    await expect(updateProfile(db, user.id, { name: "   " })).rejects.toBeInstanceOf(DomainError);
  });
});

describe("code requests from one address", () => {
  const t0 = new Date("2026-01-01T10:00:00Z");
  const address = "203.0.113.9";
  const limit = config.maxCodesPerAddress;

  async function useUpAddress(send = vi.fn().mockResolvedValue(undefined)) {
    for (let i = 0; i < limit; i++) {
      await requestLoginCode(db, { send }, `person${i}@example.com`, { address, now: t0 });
    }
    return send;
  }

  it("rejects the request after the limit, for a different email, and sends nothing", async () => {
    const send = await useUpAddress();
    expect(send).toHaveBeenCalledTimes(limit);
    await expectCode(requestLoginCode(db, { send }, "one-more@example.com", { address, now: t0 }), "rate_limited");
    expect(send).toHaveBeenCalledTimes(limit);
    await expectCode(verifyLoginCode(db, "one-more@example.com", "12345", t0), "expired");
  });

  it("leaves other addresses alone", async () => {
    await useUpAddress();
    await expect(
      requestLoginCode(db, mailer(), "one-more@example.com", { address: "203.0.113.10", now: t0 }),
    ).resolves.toBeUndefined();
  });

  it("opens again after the window", async () => {
    await useUpAddress();
    const later = new Date(t0.getTime() + (config.passwordAttemptWindowMinutes + 1) * 60_000);
    await expect(
      requestLoginCode(db, mailer(), "one-more@example.com", { address, now: later }),
    ).resolves.toBeUndefined();
  });

  it("answers the same for an email with an account, one without, and an over-requested one", async () => {
    await requestLoginCode(db, mailer(), "member@example.com", { address: "198.51.100.1", now: t0 });
    await verifyLoginCode(db, "member@example.com", "12345", t0);
    for (let i = 0; i < config.maxCodesPer10Minutes; i++) {
      await requestLoginCode(db, mailer(), "busy@example.com", { address: "198.51.100.2", now: t0 });
    }
    await useUpAddress();

    const answer = (email: string, from: string) =>
      requestLoginCode(db, mailer(), email, { address: from, now: t0 }).catch((error) => ({
        code: error.code,
        message: error.message,
      }));
    const member = await answer("member@example.com", address);
    expect(member).toMatchObject({ code: "rate_limited" });
    expect(await answer("stranger@example.com", address)).toEqual(member);
    expect(await answer("busy@example.com", "198.51.100.3")).toEqual(member);
  });

  it("does not spend the limit on a malformed email", async () => {
    for (let i = 0; i < limit; i++) {
      await expectCode(requestLoginCode(db, mailer(), "not-an-email", { address, now: t0 }), "invalid");
    }
    await expect(requestLoginCode(db, mailer(), "ali@example.com", { address, now: t0 })).resolves.toBeUndefined();
  });

  it("does not let a new address get round the limit for one email", async () => {
    for (let i = 0; i < config.maxCodesPer10Minutes; i++) {
      await requestLoginCode(db, mailer(), "ali@example.com", { address: `198.51.100.${i}`, now: t0 });
    }
    await expectCode(requestLoginCode(db, mailer(), "ali@example.com", { address: "198.51.100.99", now: t0 }), "rate_limited");
  });
});
