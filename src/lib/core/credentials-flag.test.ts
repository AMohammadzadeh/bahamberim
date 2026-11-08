import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../db/test-db";
import { createOutboxMailer } from "./mailer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function load() {
  vi.resetModules();
  const [credentials, { config }] = await Promise.all([
    import("./credentials"),
    import("../config"),
  ]);
  return { db: await createTestDb(), credentials, config };
}

describe("the password sign-in switch", () => {
  it("is off when PASSWORD_LOGIN=0: nobody can sign up or sign in", async () => {
    vi.stubEnv("PASSWORD_LOGIN", "0");
    const { db, credentials, config } = await load();
    expect(config.passwordLogin).toBe(false);
    const here = { address: "10.0.0.1" };
    await expect(
      credentials.registerWithPassword(
        db,
        { username: "sara_m", name: "سارا", password: "a fine long passphrase", email: "sara@example.com", code: "12345" },
        here,
      ),
    ).rejects.toMatchObject({ code: "unavailable" });
    await expect(
      credentials.requestSignupCode(
        db,
        createOutboxMailer(db, { log: false }),
        { username: "sara_m", name: "سارا", password: "a fine long passphrase", email: "sara@example.com" },
        here,
      ),
    ).rejects.toMatchObject({ code: "unavailable" });
    await expect(
      credentials.loginWithPassword(db, { username: "sara_m", password: "a fine long passphrase" }, here),
    ).rejects.toMatchObject({ code: "unavailable" });
  });

  it("is on when PASSWORD_LOGIN=1, and off by default in production", async () => {
    vi.stubEnv("PASSWORD_LOGIN", "1");
    expect((await load()).config.passwordLogin).toBe(true);

    vi.unstubAllEnvs();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PASSWORD_LOGIN", undefined as unknown as string);
    expect((await load()).config.passwordLogin).toBe(false);
  });
});
