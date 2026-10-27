import { describe, expect, it } from "vitest";
import { extractCoordinates, isAllowedMapHost, resolveMapLink } from "./links";

describe("reading coordinates from map links", () => {
  const cases: [string, string, { lat: number; lng: number }][] = [
    ["Google @ form", "https://www.google.com/maps/place/Foo/@35.8048687,51.4766405,17z/data=!3m1", { lat: 35.8048687, lng: 51.4766405 }],
    ["Google pin data", "https://www.google.com/maps/place/Foo/data=!4m2!3d35.80!4d51.47", { lat: 35.8, lng: 51.47 }],
    ["Google q=", "https://maps.google.com/?q=35.8037874,51.4771572", { lat: 35.8037874, lng: 51.4771572 }],
    ["encoded comma", "https://www.google.com/maps?q=35.80%2C51.47", { lat: 35.8, lng: 51.47 }],
    ["OSM hash", "https://www.openstreetmap.org/#map=18/35.7997369/51.433544", { lat: 35.7997369, lng: 51.433544 }],
    ["OSM marker", "https://www.openstreetmap.org/?mlat=35.7&mlon=51.4#map=16/35.7/51.4", { lat: 35.7, lng: 51.4 }],
    ["lat and lng params", "https://neshan.org/maps/?lat=35.77&lng=51.36", { lat: 35.77, lng: 51.36 }],
    ["center param", "https://balad.ir/?center=35.75,51.40", { lat: 35.75, lng: 51.4 }],
    ["path segment", "https://balad.ir/location/35.7661083,51.3575375", { lat: 35.7661083, lng: 51.3575375 }],
    ["geo uri", "geo:35.75,51.4", { lat: 35.75, lng: 51.4 }],
  ];
  it.each(cases)("%s", (_name, url, expected) => {
    expect(extractCoordinates(url)).toEqual(expected);
  });

  it("finds nothing in links without coordinates or with impossible ones", () => {
    expect(extractCoordinates("https://www.google.com/maps/place/Foo")).toBeNull();
    expect(extractCoordinates("https://example.com/?q=999.1,51.4")).toBeNull();
    expect(extractCoordinates("hello")).toBeNull();
  });
});

describe("allowed hosts", () => {
  it("accepts map providers and their subdomains only", () => {
    expect(isAllowedMapHost("maps.google.com")).toBe(true);
    expect(isAllowedMapHost("nshn.ir")).toBe(true);
    expect(isAllowedMapHost("evil-google.com")).toBe(false);
    expect(isAllowedMapHost("google.com.evil.test")).toBe(false);
    expect(isAllowedMapHost("localhost")).toBe(false);
  });
});

describe("resolving pasted links", () => {
  const res = (location: string | null, status = 302) =>
    new Response(null, { status, headers: location ? { location } : {} });

  it("reads a direct link without any request", async () => {
    const fetcher = () => {
      throw new Error("must not be called");
    };
    expect(await resolveMapLink("https://maps.google.com/?q=35.8,51.4", fetcher)).toEqual({ lat: 35.8, lng: 51.4 });
  });

  it("follows a short link to the real one", async () => {
    const calls: string[] = [];
    const fetcher = async (url: string) => {
      calls.push(url);
      return url.includes("nshn.ir")
        ? res("https://neshan.org/maps?center=35.7,51.4")
        : res(null, 200);
    };
    expect(await resolveMapLink("https://nshn.ir/abc123", fetcher)).toEqual({ lat: 35.7, lng: 51.4 });
    expect(calls).toEqual(["https://nshn.ir/abc123"]);
  });

  it("refuses to follow a redirect to a host that is not a map provider", async () => {
    const calls: string[] = [];
    const fetcher = async (url: string) => {
      calls.push(url);
      return res("http://169.254.169.254/latest/meta-data");
    };
    await expect(resolveMapLink("https://goo.gl/x", fetcher)).rejects.toMatchObject({ code: "invalid" });
    expect(calls).toEqual(["https://goo.gl/x"]);
  });

  it("rejects links from unknown sites, broken text and non-web schemes", async () => {
    await expect(resolveMapLink("https://example.com/?q=35.8,51.4")).rejects.toMatchObject({ code: "invalid" });
    await expect(resolveMapLink("not a link")).rejects.toMatchObject({ code: "invalid" });
    await expect(resolveMapLink("javascript:alert(1)")).rejects.toMatchObject({ code: "invalid" });
  });

  it("gives up on a link with no location and on redirect loops", async () => {
    const loop = async () => res("https://goo.gl/again");
    await expect(resolveMapLink("https://goo.gl/loop", loop)).rejects.toMatchObject({ code: "invalid" });
    const none = async () => res(null, 200);
    await expect(resolveMapLink("https://www.google.com/maps/place/Foo", none)).rejects.toMatchObject({ code: "invalid" });
  });

  it("reports a network failure clearly", async () => {
    const down = async () => {
      throw new Error("offline");
    };
    await expect(resolveMapLink("https://goo.gl/x", down)).rejects.toMatchObject({ code: "unavailable" });
  });
});
