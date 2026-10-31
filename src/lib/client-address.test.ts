import { describe, expect, it } from "vitest";
import { clientAddress } from "./client-address";

const from = (values: Record<string, string>) => new Headers(values);

describe("the address attempts are counted against", () => {
  it("is the entry our proxy appended, whatever the client put before it", () => {
    expect(clientAddress(from({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.9" }))).toBe("203.0.113.9");
  });

  it("does not change when the client invents new forwarded values", () => {
    const spoofed = ["9.9.9.9, 203.0.113.9", "8.8.8.8, 7.7.7.7, 203.0.113.9"];
    expect(spoofed.map((value) => clientAddress(from({ "x-forwarded-for": value })))).toEqual([
      "203.0.113.9",
      "203.0.113.9",
    ]);
  });

  it("ignores x-real-ip, which a proxy in front of us may pass through untouched", () => {
    const headers = from({ "x-real-ip": "6.6.6.6", "x-forwarded-for": "203.0.113.9" });
    expect(clientAddress(headers)).toBe("203.0.113.9");
    expect(clientAddress(from({ "x-real-ip": "6.6.6.6" }))).toBe("unknown");
  });

  it("counts back past further trusted proxies when there are more than one", () => {
    const headers = from({ "x-forwarded-for": "1.1.1.1, 203.0.113.9, 10.0.0.2" });
    expect(clientAddress(headers, 2)).toBe("203.0.113.9");
  });

  it("falls back to one shared bucket when no trusted entry can be read", () => {
    expect(clientAddress(from({}))).toBe("unknown");
    expect(clientAddress(from({ "x-forwarded-for": "203.0.113.9" }), 2)).toBe("unknown");
    expect(clientAddress(from({ "x-forwarded-for": "not-an-address" }))).toBe("unknown");
  });

  it("reads IPv6 addresses", () => {
    expect(clientAddress(from({ "x-forwarded-for": "1.1.1.1, 2001:db8::1" }))).toBe("2001:db8::1");
  });
});
