import { describe, expect, it } from "vitest";
import { captureAcquisition, parseAcquisitionSession } from "./acquisition";

describe("acquisition privacy boundary", () => {
  it("keeps campaign labels but strips private routes, query strings and referrer paths", () => {
    expect(captureAcquisition(new URL("https://baham-berim.ir/join/secret-token?utm_source=instagram&utm_medium=paid_social&utm_campaign=autumn&email=private@example.com"), "https://www.instagram.com/private?token=secret")).toEqual({
      source: "instagram", medium: "paid_social", campaign: "autumn",
      referrerHost: "www.instagram.com", landingPath: "/join/:token",
    });
  });
  it("drops personal campaign values, unknown paths, IP addresses and internal referrers", () => {
    expect(captureAcquisition(new URL("https://baham-berim.ir/private-person?utm_source=person@example.com&utm_medium=https://evil.test/&utm_campaign=09123456789"), "https://127.0.0.1/private")).toEqual({
      source: null, medium: null, campaign: null, referrerHost: null, landingPath: "/other",
    });
    expect(captureAcquisition(new URL("https://baham-berim.ir/l/secret-id/settings"), "https://baham-berim.ir/join/token").referrerHost).toBeNull();
    expect(parseAcquisitionSession("%broken")).toBeNull();
    expect(parseAcquisitionSession(encodeURIComponent(JSON.stringify({ token: "secret" })))).toBeNull();
  });
});
