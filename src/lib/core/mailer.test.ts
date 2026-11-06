import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../db/test-db";
import { createOutboxMailer } from "./mailer";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("mock mail stdout privacy", () => {
  it.each(["production", "development"])("stores mock mail in %s, and prints credentials only in development", async (mode) => {
    vi.stubEnv("NODE_ENV", mode);
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const db = await createTestDb();
    await createOutboxMailer(db).send({ to: "sara@example.com", subject: "sign in", body: "code 48213", kind: "login_code" });
    const messages = await db.query.emails.findMany();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ to: "sara@example.com", subject: "sign in", body: "code 48213", kind: "login_code" });
    if (mode === "production") expect(out).not.toHaveBeenCalled();
    else expect(out).toHaveBeenCalledWith(expect.stringContaining("code 48213"));
  });
});
