import { describe, expect, it } from "vitest";
import { navigationLink } from "./navigation-link";

const place = { name: "کافه (لمیز)", lat: 35.8, lng: 51.4 };
const google = "https://www.google.com/maps/dir/?api=1&destination=35.8,51.4";

describe("navigationLink", () => {
  it("opens the phone's map app on Android, with the coordinates and the name", () => {
    const android = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";
    expect(navigationLink(place, android)).toBe(`geo:35.8,51.4?q=35.8,51.4(${encodeURIComponent("کافه ")}%28${encodeURIComponent("لمیز")}%29)`);
  });

  it.each([
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"],
    ["desktop", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36"],
    ["unrecognised", "SomethingUnknown/1.0"],
    ["unknown yet, as during server rendering", ""],
  ])("uses Google Maps on %s", (_device, userAgent) => {
    expect(navigationLink(place, userAgent)).toBe(google);
  });
});
