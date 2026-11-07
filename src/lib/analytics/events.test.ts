import { describe, expect, it } from "vitest";
import { ANALYTICS_EVENTS, buildEvent, parseBrowserEvent, redactPath } from "./events";

describe("the event names", () => {
  it("are exactly the funnel the Phase 1 gates need, plus pageviews", () => {
    expect(Object.keys(ANALYTICS_EVENTS).sort()).toEqual([
      "invite_accepted",
      "invite_opened",
      "invite_sent",
      "list_created",
      "pageview",
      "pick_tapped",
      "place_added",
      "visit_recorded",
    ]);
  });

  it.each([
    ["pageview", "/lists", {}],
    ["list_created", "/lists/new", {}],
    ["invite_sent", "/l/_id_/invite", {}],
    ["invite_opened", "/join/_id_", {}],
    ["invite_accepted", "/join/_id_", {}],
    ["place_added", "/l/_id_/add/form", { method: "search" }],
    ["pick_tapped", "/l/_id_/pick", {}],
    ["visit_recorded", "/p/_id_", {}],
  ] as const)("%s keeps its name, path and allowed props", (name, path, props) => {
    expect(buildEvent(name, props, path)).toEqual({ name, path, props });
  });
});

describe("what never leaves", () => {
  it("drops every property the event does not allow", () => {
    const raw = {
      method: "map",
      email: "sara@example.com",
      name: "Sara",
      phone: "09120000000",
      token: "abc123",
      listName: "شمال",
      placeName: "کافه",
      url: "https://baham-berim.ir/join/abc123",
    };
    expect(buildEvent("place_added", raw, "/").props).toEqual({ method: "map" });
    expect(buildEvent("list_created", raw, "/").props).toEqual({});
  });

  it("drops an allowed property whose value is not on the list", () => {
    expect(buildEvent("place_added", { method: "sara@example.com" }, "/").props).toEqual({});
    expect(buildEvent("place_added", { method: 5 }, "/").props).toEqual({});
    expect(buildEvent("place_added", { method: "constructor" }, "/").props).toEqual({});
  });

  it.each([
    ["/join/s3cr3t-token", "/join/_id_"],
    ["/join/s3cr3t-token?auto=1", "/join/_id_"],
    ["/l/list-1/invite", "/l/_id_/invite"],
    ["/p/place-1/edit", "/p/_id_/edit"],
    ["/signin?next=%2Fjoin%2Fs3cr3t-token%3Fauto%3D1", "/signin"],
    ["/unsubscribe?token=s3cr3t-token", "/unsubscribe"],
    ["/lists#s3cr3t-token", "/lists"],
    ["/some-future-route/s3cr3t-token", "/_id_/_id_"],
    ["https://evil.example/join/s3cr3t-token", "/_id_/_id_/join/_id_"],
    ["/", "/"],
    ["", "/"],
  ])("redacts %s to %s", (raw, expected) => {
    expect(redactPath(raw)).toBe(expected);
  });

  it("redacts the path of every event, whoever built it", () => {
    expect(buildEvent("invite_opened", {}, "/join/s3cr3t-token").path).toBe("/join/_id_");
  });
});

describe("events a browser reports", () => {
  const body = (value: unknown) => JSON.stringify(value);

  it("accepts the events only a browser can see, with the path redacted", () => {
    expect(parseBrowserEvent(body({ name: "invite_opened", path: "/join/s3cr3t-token?auto=1" }))).toEqual({
      name: "invite_opened",
      path: "/join/_id_",
      props: {},
    });
  });

  it("refuses events the server confirms itself, so a browser cannot forge them", () => {
    for (const name of ["list_created", "invite_accepted", "place_added", "visit_recorded"]) {
      expect(parseBrowserEvent(body({ name, path: "/" }))).toBeNull();
    }
  });

  it("carries no properties from the browser", () => {
    expect(parseBrowserEvent(body({ name: "pageview", path: "/", props: { email: "sara@example.com" } }))?.props).toEqual({});
  });

  it.each(["", "not json", "null", "[]", '"pageview"', body({ name: "nope", path: "/" }), body({ name: "toString", path: "/" }), body({ name: "pageview" }), body({ name: "pageview", path: 5 })])(
    "ignores the malformed body %s",
    (raw) => {
      expect(parseBrowserEvent(raw)).toBeNull();
    },
  );
});
