import { describe, expect, it, vi } from "vitest";
const report = vi.hoisted(() => vi.fn());
vi.mock("./report-unexpected", () => ({ reportUnexpected: report }));
import { createMailDiagnostics, mailFailure } from "./mail-diagnostics";

describe("safe mail diagnostics", () => {
  it.each([["ETIMEDOUT", "timeout"], ["ECONNECTION", "connection"], ["ETLS", "connection"], ["EPROTOCOL", "rejection"], ["EAUTH", "authentication"], ["EENVELOPE", "rejection"], ["private", "unknown"]])("allowlists %s", (code, expected) => {
    expect(mailFailure({ code, message: "secret@example.com OTP 12345", response: "password=private" })).toBe(expected);
  });
  it("ignores hostile getters and never serializes exception payloads", () => {
    expect(mailFailure({ get code() { throw new Error("secret"); } })).toBe("unknown");
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    const record = createMailDiagnostics(() => 100);
    record("login_code", 0, mailFailure({ code: "ETIMEDOUT", toJSON() { throw new Error("secret"); }, message: "recipient@example.com" }));
    expect(JSON.parse(output.mock.calls[0][0]).fields).toEqual({ kind: "login_code", outcome: "failed", elapsedMs: 100, category: "timeout" });
    output.mockRestore();
  });
  it("reports once per window after five failures, never for acceptance", () => {
    report.mockClear();
    const output = vi.spyOn(console, "log").mockImplementation(() => {});
    let time = 0;
    const record = createMailDiagnostics(() => time);
    for (let n = 0; n < 30; n++) record("weekly_reminder", time);
    expect(report).not.toHaveBeenCalled();
    for (let n = 0; n < 30; n++) record("weekly_reminder", time, "quota");
    expect(report).toHaveBeenCalledTimes(1);
    time = 300_000;
    for (let n = 0; n < 5; n++) record("place_added", time, "connection");
    expect(report).toHaveBeenCalledTimes(2);
    output.mockRestore();
  });
});
