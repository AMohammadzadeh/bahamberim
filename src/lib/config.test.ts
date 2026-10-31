import { describe, expect, it } from "vitest";
import { parseProxyHops } from "./config";

describe("TRUSTED_PROXY_HOPS", () => {
  it("defaults to one proxy when unset", () => {
    expect(parseProxyHops(undefined)).toBe(1);
  });

  it("accepts a positive whole number", () => {
    expect(parseProxyHops("1")).toBe(1);
    expect(parseProxyHops("3")).toBe(3);
  });

  it.each(["", "0", "-1", "1.5", "bogus", " 1", "99999999999999999999"])("rejects %j", (value) => {
    expect(() => parseProxyHops(value)).toThrow("TRUSTED_PROXY_HOPS");
  });
});
