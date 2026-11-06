import { readLogContext } from "./log-context";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "./log";

afterEach(() => vi.restoreAllMocks());

describe("structured server logs", () => {
  it("writes one JSON line to stdout per level, with protected envelope fields and an Error stack", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const log = createLogger(readLogContext(new Headers({ "x-request-id": "e60c4442-27c1-4fc4-bfa9-48cd02c3d41b", "x-log-route": "/api/health" })));
    log.info("first\nsecond", { level: "fake", requestId: "fake" });
    log.warn("slow");
    log.error("failed", { error: new Error("database unavailable") });
    const records = out.mock.calls.map(([line]) => JSON.parse(String(line)));
    expect(records.map((r) => r.level)).toEqual(["info", "warn", "error"]);
    for (const record of records) {
      expect(record).toMatchObject({ requestId: "e60c4442-27c1-4fc4-bfa9-48cd02c3d41b", route: "/api/health" });
      expect(new Date(record.time).toISOString()).toBe(record.time);
    }
    expect(records[0].message).toBe("first\nsecond");
    expect(records[2].fields.error).toMatchObject({ name: "Error", message: "database unavailable", stack: expect.stringContaining("log.test.ts:") });
    for (const [line] of out.mock.calls) expect(String(line)).not.toContain("\n");
  });
});

describe("log privacy and failure isolation", () => {
  const secrets = ["sara@example.com", "09121234567", "blue tulip meadow", "48213", "4f9a1c7be2d84a06b3f15c9e7d20a8614f9a1c7be2d84a06b3f15c9e7d20a861", "Zx81kLmQ2pTr", "private-cookie", "private-header"];
  it("removes every personal-data type from nested fields, field names, messages, errors and their causes", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const [email, phone, password, code, session, inviteToken, cookie, authorization] = secrets;
    const messages = [
      `could not send to ${email}`, `sms failed for ${phone}`, `password="${password}"`,
      `wrong code ${code}`, `session=${session}`, `/join/${inviteToken}?code=${code}`,
      `Cookie: bb_session=${cookie}`, `Authorization: Bearer ${authorization}`,
    ];
    for (const message of messages) {
      const error = new Error(message, { cause: new Error(message) });
      createLogger().error(message, { nested: [{ email, phone, password, code, session, inviteToken, cookie, authorization, error, note: message, [email]: phone }] });
    }
    expect(out).toHaveBeenCalledTimes(messages.length);
    for (const [line] of out.mock.calls) {
      for (const secret of secrets) expect(String(line)).not.toContain(secret);
      expect(JSON.parse(String(line))).toMatchObject({ requestId: null, route: null });
    }
  });

  it("survives circular values, unsupported values, hostile getters and a broken stdout", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(() => createLogger().warn("circular", { loop })).not.toThrow();
    expect(out).toHaveBeenCalledTimes(1);
    expect(() => createLogger().error("bigint", { value: BigInt(1) })).not.toThrow();
    expect(() => createLogger().error("getter", { get value() { throw new Error("do not leak"); } })).not.toThrow();
    out.mockImplementation(() => { throw new Error("stdout gone"); });
    expect(() => createLogger().info("still safe")).not.toThrow();
  });
});
it("does not execute a caller's toJSON after the privacy boundary", () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  createLogger().error("failed", { value: { toJSON: () => "sara@example.com" } });
  expect(out).toHaveBeenCalledTimes(1);
  expect(String(out.mock.calls[0][0])).not.toContain("sara@example.com");
});
it("redacts the SMTP pass alias in nested auth objects and error diagnostics", () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  createLogger().error("auth failed", { nested: { auth: { pass: "blue tulip meadow" } }, error: new Error("auth failed pass=blue tulip meadow") });
  expect(out).toHaveBeenCalledTimes(1);
  expect(String(out.mock.calls[0][0])).not.toMatch(/blue|tulip|meadow/);
});

it("keeps pass-related diagnostic keys and labels", () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  const diagnostics = { passed: 3, bypass: false, passCount: 4, compass: "north" };
  createLogger().info("passed: 3, bypass: false, passCount: 4, compass: north", diagnostics);
  expect(out).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(out.mock.calls[0][0]))).toMatchObject({
    message: "passed: 3, bypass: false, passCount: 4, compass: north", fields: diagnostics,
  });
});
