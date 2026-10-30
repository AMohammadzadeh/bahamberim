import { describe, expect, it } from "vitest";
import { parseTheme, themeColor } from "./theme";

describe("theme setting", () => {
  it("is light unless dark or automatic was chosen", () => {
    expect(parseTheme(undefined)).toBe("light");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBe("system");
    expect(parseTheme("blue")).toBe("light");
  });

  it("gives the browser bar one colour, or both for automatic", () => {
    expect(themeColor("light")).toBe("#fdfcfd");
    expect(themeColor("dark")).toBe("#121113");
    expect(themeColor("system")).toHaveLength(2);
  });
});
