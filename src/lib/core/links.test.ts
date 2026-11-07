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

describe("share pages that keep the coordinates in the page", () => {
  const page = (body: string) => async () => new Response(body, { status: 200 });
  it("reads a Neshan share page", async () => {
    const fetcher = async (url: string) =>
      url.includes("nshn.ir")
        ? new Response(null, { status: 301, headers: { location: "https://neshan.org/maps/share/x" } })
        : new Response('<div id="map" data-ssr-loc="51.3789,35.7696"></div>', { status: 200 });
    expect(await resolveMapLink("https://nshn.ir/x", fetcher)).toEqual({ lat: 35.7696, lng: 51.3789 });
  });
  it("reads a Balad place page", async () => {
    expect(
      await resolveMapLink("https://balad.ir/p/abc", page('{"latitude":35.76964,"longitude":51.37921}')),
    ).toEqual({ lat: 35.76964, lng: 51.37921 });
  });
});

describe("Google place pages without an explicit pin", () => {
  const input = "https://maps.app.goo.gl/3NehXmhYsug4zWj6A?g_st=ac";
  // Captured from the reported share link on 2026-11-07, without tracking parameters.
  const location = "https://www.google.com/maps/place/Tehran+Province,+Tehran,+District+6,+Gandhi+St,+No.+28,+PCX7%2BF3C+Gandhi+Shopping+Ctr,+Iran/data=!4m2!3m1!1s0x3f8e06b8d80f0537:0xf168457319af33d2!18m1!1e1";

  it.each([
    ["the visitor's default viewport in Germany", "51.175807%2C10.45411935"],
    ["a viewport that happens to be near Tehran", "35.7302272%2C51.4523136"],
  ])("asks for a map selection instead of guessing from %s", async (_name, center) => {
    const fetcher = async (url: string) => url.includes("goo.gl")
      ? new Response(null, { status: 302, headers: { location } })
      : new Response(`<meta content="https://maps.google.com/maps/api/staticmap?center=${center}&amp;zoom=6">`);

    await expect(resolveMapLink(input, fetcher)).rejects.toMatchObject({
      code: "invalid",
      message: "مکانی توی این لینک پیدا نشد. می‌تونی مکان رو روی نقشه انتخاب کنی",
    });
  });
});

describe("Google share links with explicit pin coordinates", () => {
  it("reads the destination pin ahead of the viewport after the redirect", async () => {
    const fetcher = async () => new Response(null, {
      status: 302,
      headers: { location: "https://www.google.com/maps/place/Example/@51.175807,10.45411935,6z/data=!3d35.8!4d51.4" },
    });
    expect(await resolveMapLink("https://maps.app.goo.gl/pin", fetcher)).toEqual({ lat: 35.8, lng: 51.4 });
  });
});


describe("Google places identified without coordinates in their share URL", () => {
  it("automatically imports the reported Gandhi link using its matching place record", async () => {
    // Minimal selected-place fields from Google's live response on 2026-11-07.
    // The viewport is deliberately in Germany, independently of the selected place.
    const place = [null, null, null, null, null, null, null, null, null,
      [null, null, 35.7487048, 51.4126417], "0x3f8e06b8d80f0537:0xf168457319af33d2"];
    const body = ")]}'\n" + JSON.stringify([null, null, null, null,
      [[5122760, 10.45411935, 51.175807]], null, place]);
    const location = "https://www.google.com/maps/place/Tehran,+PCX7%2BF3C+Gandhi+Shopping+Ctr/data=!4m2!3m1!1s0x3f8e06b8d80f0537:0xf168457319af33d2";
    const fetcher = async (url: string) => url.includes("goo.gl")
      ? new Response(null, { status: 302, headers: { location } })
      : new URL(url).pathname === "/maps/preview/place"
        ? new Response(body)
        : new Response('<meta content="https://maps.google.com/maps/api/staticmap?center=51.175807%2C10.45411935">');
    await expect(resolveMapLink("https://maps.app.goo.gl/3NehXmhYsug4zWj6A?g_st=ac", fetcher))
      .resolves.toEqual({ lat: 35.7487048, lng: 51.4126417 });
  });
});


describe("Google place URL variants", () => {
  it.each([
    "https://www.google.com/maps?ftid=0x3f8e06b8d80f0537%3A0xf168457319af33d2",
    "https://www.google.com/maps?cid=17395229921373008850",
    "https://maps.google.com/?q=place_id:ChIJNwUP2LgGjj8R0jOvGXNFaPE",
    "https://www.google.com/maps/search/?api=1&query=Gandhi&query_place_id=ChIJNwUP2LgGjj8R0jOvGXNFaPE",
    "https://www.google.com/maps/place/Gandhi/@51.17,10.45,6z/data=!1s0x3f8e06b8d80f0537:0xf168457319af33d2",
  ])("imports the selected place for %s", async (input) => {
    const record = Array<unknown>(11).fill(null);
    record[9] = [null, null, 35.7487048, 51.4126417];
    record[10] = "0x3f8e06b8d80f0537:0xf168457319af33d2";
    const body = ")]}'\n" + JSON.stringify([null, null, null, null, [[1, 10.45, 51.17]], null, record]);
    await expect(resolveMapLink(input, async () => new Response(body)))
      .resolves.toEqual({ lat: 35.7487048, lng: 51.4126417 });
  });
});


describe("Google place resolution failures", () => {
  const input = "https://www.google.com/maps/place/Gandhi/@51.17,10.45,6z/data=!1s0x3f8e06b8d80f0537:0xf168457319af33d2";
  const record = (coordinates: unknown, id: unknown) =>
    [null, null, null, null, null, null, null, null, null, coordinates, id];
  const page = (place: unknown) => ")]}'\n" + JSON.stringify([null, null, null, null,
    [[5122760, 10.45411935, 51.175807]], null, place]);

  it.each([
    ["another place", page(record([null, null, 35.7487048, 51.4126417], "0x1:0x2"))],
    ["no selected place", page(null)],
    ["out-of-range latitude", page(record([null, null, 95, 51.4], "0x3f8e06b8d80f0537:0xf168457319af33d2"))],
    ["string coordinates", page(record([null, null, "35.7", 51.4], "0x3f8e06b8d80f0537:0xf168457319af33d2"))],
    ["a changed response layout", page({ coordinates: [35.7, 51.4] })],
    ["malformed JSON", ")]}'\n["],
    ["a consent page", '<html><meta content="staticmap?center=35.7,51.4"></html>'],
  ])("does not import a viewport or guessed pin from %s", async (_name, body) => {
    await expect(resolveMapLink(input, async () => new Response(body)))
      .rejects.toMatchObject({ code: "invalid" });
  });

  it.each([429, 500, 503])("reports Google HTTP %s as unavailable", async (status) => {
    await expect(resolveMapLink(input, async () => new Response(null, { status })))
      .rejects.toMatchObject({ code: "unavailable" });
  });

  it("reports a failed response stream through the normal retryable error", async () => {
    const fetcher = async () => new Response(new ReadableStream({
      start(controller) { controller.error(new Error("connection lost")); },
    }));
    await expect(resolveMapLink(input, fetcher)).rejects.toMatchObject({ code: "unavailable" });
  });

  it("cancels an oversized response instead of buffering an unbounded body", async () => {
    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(2_000_001)); },
      cancel() { cancelled = true; },
    });
    await expect(resolveMapLink(input, async () => new Response(stream)))
      .rejects.toMatchObject({ code: "unavailable" });
    expect(cancelled).toBe(true);
  });
});

it("imports encoded pin data without needing Google place lookup", async () => {
  const input = "https://www.google.com/maps/place/Gandhi/data=%213d35.8%214d51.4%211s0x3f8e06b8d80f0537%3A0xf168457319af33d2";
  await expect(resolveMapLink(input, async () => { throw new Error("offline"); }))
    .resolves.toEqual({ lat: 35.8, lng: 51.4 });
});

it("does not follow redirects using unsupported protocols", async () => {
  const fetcher = async () => new Response(null, {
    status: 302, headers: { location: "ftp://maps.google.com/?q=35.8,51.4" },
  });
  await expect(resolveMapLink("https://maps.app.goo.gl/bad", fetcher))
    .rejects.toMatchObject({ code: "invalid" });
});


it.each([
  "https://www.google.com/maps/place/Foo/@51.17,10.45,6z/data=!1sunknown-place-id",
  "https://www.google.com/maps/@51.17,10.45,6z?cid=18446744073709551616",
])("does not turn an unsupported identity into a viewport pin: %s", async (input) => {
  await expect(resolveMapLink(input, async () => new Response(null)))
    .rejects.toMatchObject({ code: "invalid" });
});


it("resolves the matching place when explicit pin numbers are invalid, without importing its viewport", async () => {
  const input = "https://www.google.com/maps/place/Gandhi/@51.17,10.45,6z/data=!1s0x3f8e06b8d80f0537:0xf168457319af33d2!3d95!4d51.4";
  const record = [null, null, null, null, null, null, null, null, null,
    [null, null, 35.7487048, 51.4126417], "0x3f8e06b8d80f0537:0xf168457319af33d2"];
  const body = ")]}'\n" + JSON.stringify([null, null, null, null, null, null, record]);
  await expect(resolveMapLink(input, async () => new Response(body)))
    .resolves.toEqual({ lat: 35.7487048, lng: 51.4126417 });
  expect(extractCoordinates("https://www.google.com/maps/place/Foo/@51.17,10.45,6z/data=!3d95!4d51.4")).toBeNull();
});

it.each([429, 503])("reports a temporary short-link HTTP %s failure as retryable", async (status) => {
  await expect(resolveMapLink("https://maps.app.goo.gl/3NehXmhYsug4zWj6A", async () => new Response(null, { status })))
    .rejects.toMatchObject({ code: "unavailable" });
});

describe("Google directions links", () => {
  it.each([
    "https://www.google.com/maps/dir/Origin/Destination/@51.17,10.45,6z/data=!4m2!1m1!1s0x3f8e06b8d80f0537:0xf168457319af33d2",
    "https://www.google.com/maps/dir/Origin/Destination/data=!1m1!1s0x3f8e06b8d80f0537:0xf168457319af33d2!3d35.7487048!4d51.4126417",
    "https://www.google.com/maps/dir/?api=1&origin=35.7,51.4&destination=Somewhere",
  ])("does not import an origin, waypoint or viewport from an ambiguous route: %s", async (input) => {
    const origin = [null, null, null, null, null, null, null, null, null,
      [null, null, 35.7487048, 51.4126417], "0x3f8e06b8d80f0537:0xf168457319af33d2"];
    const body = ")]}'\n" + JSON.stringify([null, null, null, null, null, null, origin]);
    await expect(resolveMapLink(input, async () => new Response(body)))
      .rejects.toMatchObject({ code: "invalid" });
  });

  it.each([
    "https://www.google.com/maps/dir/?api=1&origin=50,10&destination=35.8,51.4",
    "https://maps.google.com/?saddr=50,10&daddr=35.8,51.4",
  ])("imports an explicitly supplied destination without a lookup: %s", async (input) => {
    await expect(resolveMapLink(input, async () => { throw new Error("offline"); }))
      .resolves.toEqual({ lat: 35.8, lng: 51.4 });
  });

  it("looks up destination_place_id instead of a waypoint ID in the path", async () => {
    const input = "https://www.google.com/maps/dir/Origin/Destination/data=!1m1!1s0x3f8e06b8d80f0537:0xf168457319af33d2!3d35.7487048!4d51.4126417?api=1&destination=Googleplex&destination_place_id=ChIJj61dQgK6j4AR4GeTYWZsKWw";
    const destination = [null, null, null, null, null, null, null, null, null,
      [null, null, 37.4220541, -122.0853242], "0x808fba02425dad8f:0x6c296c66619367e0"];
    const body = ")]}'\n" + JSON.stringify([null, null, null, null, null, null, destination]);
    await expect(resolveMapLink(input, async () => new Response(body)))
      .resolves.toEqual({ lat: 37.4220541, lng: -122.0853242 });
  });
});
