import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "./db/test-db";
import type { Db } from "./db/types";
import { mailSendWindows } from "./db/schema";
import type { EmailKind } from "./core/mailer";

const transport = vi.hoisted(() => ({ sendMail: vi.fn(), close: vi.fn() }));
const createTransport = vi.hoisted(() => vi.fn(() => transport));
vi.mock("nodemailer", () => ({ default: { createTransport } }));
const testConfig = vi.hoisted(() => ({ mailMode: "smtp" }));
vi.mock("./config", () => ({ config: testConfig }));
import { createMailer, reserveMailBudget } from "./smtp";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
  vi.stubEnv("SMTP_HOST", "smtp.example.com");
  vi.stubEnv("SMTP_PORT", "587");
  vi.stubEnv("SMTP_USER", "noreply@example.com");
  vi.stubEnv("SMTP_PASSWORD", "test-only");
  vi.stubEnv("SMTP_FROM", "noreply@example.com");
  vi.stubEnv("SMTP_HOURLY_LIMIT", "2");
  vi.stubEnv("SMTP_DAILY_LIMIT", "3");
  vi.clearAllMocks();
  testConfig.mailMode = "smtp";
  transport.sendMail.mockResolvedValue({ accepted: ["recipient@example.com"], rejected: [] });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("production mail", () => {
  it("requires verified STARTTLS and does not persist OTP contents", async () => {
    await createMailer(db).send({ to: "recipient@example.com", subject: "Code", body: "12345", kind: "login_code" });
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ requireTLS: true, secure: false, tls: expect.objectContaining({ rejectUnauthorized: true }) }));
    expect(await db.query.emails.findMany()).toEqual([]);
  });
  it("sends HTML and plain text with independent sender, authentication, and support replies", async () => {
    vi.stubEnv("SMTP_USER", "support@baham-berim.ir");
    vi.stubEnv("SMTP_FROM", "با هم بریم <noreply@baham-berim.ir>");
    await createMailer(db).send({
      to: "recipient@example.com", subject: "Code", body: "06543",
      html: "<p>06543</p>", kind: "login_code",
    });
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      auth: { user: "support@baham-berim.ir", pass: "test-only" },
    }));
    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: "با هم بریم <noreply@baham-berim.ir>", replyTo: "support@baham-berim.ir",
      text: "06543", html: "<p>06543</p>", disableFileAccess: true, disableUrlAccess: true,
    }));
    expect(await db.query.emails.findMany()).toEqual([]);
  });
  it("fails closed on missing credentials or an unencrypted SMTP port", () => {
    vi.stubEnv("SMTP_PORT", "25");
    expect(() => createMailer(db)).toThrow();
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_PASSWORD", "");
    expect(() => createMailer(db)).toThrow();
    expect(createTransport).not.toHaveBeenCalled();
  });
  it("redacts provider errors and still counts failed send attempts", async () => {
    transport.sendMail.mockRejectedValue(new Error("private-recipient-and-provider-details"));
    await expect(createMailer(db).send({ to: "recipient@example.com", subject: "Code", body: "12345", kind: "login_code" })).rejects.toMatchObject({ code: "unavailable" });
    expect((await db.select().from(mailSendWindows)).map(r => r.attempts)).toEqual([1, 1]);
    expect(transport.close).toHaveBeenCalled();
  });
  it("enforces shared budgets under concurrency and rolls back daily-limit failures", async () => {
    const date = new Date("2026-10-27T09:00:00Z");
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => reserveMailBudget(db, "login_code", date)));
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(2);
    await reserveMailBudget(db, "login_code", new Date("2026-10-27T10:00:00Z"));
    await expect(reserveMailBudget(db, "login_code", new Date("2026-10-27T11:00:00Z"))).rejects.toMatchObject({ code: "rate_limited" });
    expect((await db.select().from(mailSendWindows)).some(r => r.window.endsWith("T11"))).toBe(false);
  });
  it("still sends a login code when the notification window is exhausted", async () => {
    vi.stubEnv("SMTP_HOURLY_LIMIT", "3");
    vi.stubEnv("SMTP_DAILY_LIMIT", "10");
    vi.stubEnv("SMTP_NOTIFICATION_HOURLY_LIMIT", "1");
    const send = (kind: EmailKind) => createMailer(db).send({ to: "recipient@example.com", subject: "S", body: "B", kind });
    await send("place_added");
    await expect(send("place_added")).rejects.toMatchObject({ code: "rate_limited" });
    await send("login_code");
    await send("login_code");
    expect(transport.sendMail).toHaveBeenCalledTimes(3);
  });
  it.each<EmailKind>(["place_added", "place_removed", "place_status", "weekly_reminder"])("stops %s at the hourly notification cap, below the shared limit", async (kind) => {
    vi.stubEnv("SMTP_HOURLY_LIMIT", "4");
    vi.stubEnv("SMTP_DAILY_LIMIT", "10");
    const date = new Date("2026-10-27T09:00:00Z");
    await reserveMailBudget(db, kind, date);
    await reserveMailBudget(db, kind, date);
    await expect(reserveMailBudget(db, kind, date)).rejects.toMatchObject({ code: "rate_limited" });
  });
  it("counts every notification kind against one cap, and stops at the daily cap across hours", async () => {
    vi.stubEnv("SMTP_HOURLY_LIMIT", "10");
    vi.stubEnv("SMTP_DAILY_LIMIT", "4");
    await reserveMailBudget(db, "place_added", new Date("2026-10-27T09:00:00Z"));
    await reserveMailBudget(db, "weekly_reminder", new Date("2026-10-27T10:00:00Z"));
    await expect(reserveMailBudget(db, "place_status", new Date("2026-10-27T11:00:00Z"))).rejects.toMatchObject({ code: "rate_limited" });
    await reserveMailBudget(db, "login_code", new Date("2026-10-27T11:00:00Z"));
  });
  it("counts notifications against the shared limit, which still stops login codes", async () => {
    vi.stubEnv("SMTP_HOURLY_LIMIT", "3");
    vi.stubEnv("SMTP_DAILY_LIMIT", "10");
    const date = new Date("2026-10-27T09:00:00Z");
    await reserveMailBudget(db, "place_added", date);
    await reserveMailBudget(db, "login_code", date);
    await reserveMailBudget(db, "login_code", date);
    await expect(reserveMailBudget(db, "login_code", date)).rejects.toMatchObject({ code: "rate_limited" });
  });
  it("refuses notifications when the configured cap would leave login codes no headroom", async () => {
    vi.stubEnv("SMTP_HOURLY_LIMIT", "3");
    vi.stubEnv("SMTP_DAILY_LIMIT", "10");
    vi.stubEnv("SMTP_NOTIFICATION_HOURLY_LIMIT", "3");
    const date = new Date("2026-10-27T09:00:00Z");
    await expect(reserveMailBudget(db, "place_added", date)).rejects.toMatchObject({ code: "unavailable" });
    await reserveMailBudget(db, "login_code", date);
  });
});

describe("mail outcome coverage", () => {
  it.each(["ETIMEDOUT", "ECONNECTION", "EAUTH", "EENVELOPE", "ETLS", "EPROTOCOL"])("preserves user errors for %s without leaking payload", async (code) => {
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    transport.sendMail.mockRejectedValue({ code, message: "recipient@example.com 12345 subject body secret", response: "host.private password=secret" });
    await expect(createMailer(db).send({ to: "recipient@example.com", subject: "subject", body: "12345", kind: "login_code" })).rejects.toMatchObject({ code: "unavailable" });
    expect(JSON.stringify(output.mock.calls)).not.toMatch(/recipient|12345|subject|secret|host.private/);
    expect(JSON.parse(output.mock.calls[0][0]).fields.outcome).toBe("failed");
    output.mockRestore();
  });
  it("records acceptance, rejection, budget refusal and bad budget configuration", async () => {
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    const email = { to: "recipient@example.com", subject: "S", body: "B", kind: "login_code" } satisfies Parameters<ReturnType<typeof createMailer>["send"]>[0];
    await createMailer(db).send(email);
    transport.sendMail.mockResolvedValue({ accepted: [], rejected: [email.to] });
    await expect(createMailer(db).send(email)).rejects.toMatchObject({ code: "unavailable" });
    await expect(createMailer(db).send(email)).rejects.toMatchObject({ code: "rate_limited" });
    vi.stubEnv("SMTP_HOURLY_LIMIT", "bad");
    await expect(createMailer(db).send(email)).rejects.toMatchObject({ code: "unavailable" });
    expect(output.mock.calls.map(call => JSON.parse(call[0]).fields.category)).toEqual(["none", "rejection", "quota", "configuration"]);
    expect(transport.sendMail).toHaveBeenCalledTimes(2);
    output.mockRestore();
  });
});

describe("mailer construction outcomes", () => {
  it.each([
    ["SMTP_HOST", ""], ["SMTP_USER", ""], ["SMTP_PASSWORD", ""],
    ["SMTP_FROM", ""], ["SMTP_PORT", "25"], ["SMTP_PORT", "invalid"],
  ])("records a safe configuration failure for %s=%s", async (key, value) => {
    vi.stubEnv(key, value);
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => createMailer(db)).toThrow(expect.objectContaining({ code: "unavailable" }));
    expect(output).toHaveBeenCalledTimes(1);
    expect(JSON.parse(output.mock.calls[0][0]).fields).toEqual({ kind: "configuration", outcome: "failed", category: "configuration", elapsedMs: expect.any(Number) });
    expect(createTransport).not.toHaveBeenCalled();
    expect(transport.sendMail).not.toHaveBeenCalled();
    expect(await db.select().from(mailSendWindows)).toEqual([]);
    expect(JSON.stringify(output.mock.calls)).not.toMatch(/example.com|test-only/);
  });

  it("records unsupported mail mode without creating a transport", () => {
    testConfig.mailMode = "invalid";
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => createMailer(db)).toThrow(expect.objectContaining({ code: "unavailable" }));
    expect(output).toHaveBeenCalledTimes(1);
    expect(JSON.parse(output.mock.calls[0][0]).fields).toMatchObject({ kind: "configuration", outcome: "failed", category: "configuration" });
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("records transport construction failure without leaking the exception or changing the user error", async () => {
    createTransport.mockImplementationOnce(() => { throw new Error("private-host recipient@example.com password=test-only"); });
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => createMailer(db)).toThrow(expect.objectContaining({ code: "unavailable" }));
    expect(output).toHaveBeenCalledTimes(1);
    expect(JSON.parse(output.mock.calls[0][0]).fields).toMatchObject({ kind: "configuration", outcome: "failed", category: "configuration" });
    expect(JSON.stringify(output.mock.calls)).not.toMatch(/private-host|recipient|test-only/);
    expect(transport.sendMail).not.toHaveBeenCalled();
    expect(await db.select().from(mailSendWindows)).toEqual([]);
  });
});
