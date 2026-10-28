import { describe, expect, it } from "vitest";
import { safeNext, withNext } from "./next-url";

describe("safeNext", () => {
  it("keeps paths inside the app, with their query and hash", () => {
    expect(safeNext("/lists")).toBe("/lists");
    expect(safeNext("/join/abc?x=1#top")).toBe("/join/abc?x=1#top");
    expect(safeNext(["/lists", "/other"])).toBe("/lists");
  });

  it.each([
    ["nothing", undefined],
    ["an empty string", ""],
    ["another site", "https://evil.example"],
    ["a protocol-relative address", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a tab trick", "/\t/evil.example"],
    ["a newline trick", "/\n/evil.example"],
    ["a control character", "/\u0001/evil.example"],
    ["a relative path", "lists"],
  ])("refuses %s", (_name, value) => {
    expect(safeNext(value as string | undefined)).toBeNull();
  });
});

describe("withNext", () => {
  it("adds next to a path, with ? or & as needed", () => {
    expect(withNext("/signin", "/lists")).toBe("/signin?next=%2Flists");
    expect(withNext("/signin?email=a", "/lists")).toBe("/signin?email=a&next=%2Flists");
    expect(withNext("/signin", null)).toBe("/signin");
  });
});
