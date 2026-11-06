import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { proxy } from "../proxy";
import { ACQUISITION_COOKIE, VISITOR_COOKIE, parseAcquisitionSession } from "./acquisition";

const settings = vi.hoisted(() => ({ enabled: true }));
vi.mock("./config", () => ({ config: { get productEvents() { return settings.enabled; } } }));
afterEach(() => { settings.enabled = true; });

it("passes a new tagged visitor to the first render and sets protected first-party cookies", () => {
  const response = proxy(new NextRequest("https://baham-berim.ir/?utm_source=instagram&utm_campaign=autumn"));
  const visitor = response.cookies.get(VISITOR_COOKIE);
  expect(visitor?.value).toMatch(/^[0-9a-f-]{36}$/);
  expect(visitor).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 7776000 });
  const acquisition = response.cookies.get(ACQUISITION_COOKIE)?.value;
  expect(parseAcquisitionSession(acquisition)?.acquisition).toMatchObject({ source: "instagram", campaign: "autumn", landingPath: "/" });
  expect(response.headers.get("x-middleware-request-cookie")).toContain(visitor?.value);
});

it("does not set tracking cookies when collection is off, on prefetches or on assets", () => {
  settings.enabled = false;
  expect(proxy(new NextRequest("https://baham-berim.ir/")).cookies.getAll()).toEqual([]);
  settings.enabled = true;
  for (const request of [
    new NextRequest("https://baham-berim.ir/_next/static/chunk.js"),
    new NextRequest("https://baham-berim.ir/", { headers: { "next-router-prefetch": "1" } }),
  ]) expect(proxy(request).cookies.getAll()).toEqual([]);
});

it("preserves a returning browser and session across sign-in, but starts a new campaign session", () => {
  const first = proxy(new NextRequest("https://baham-berim.ir/?utm_source=instagram&utm_campaign=autumn"));
  const visitor = first.cookies.get(VISITOR_COOKIE)?.value;
  const session = first.cookies.get(ACQUISITION_COOKIE)?.value;
  const cookie = `${VISITOR_COOKIE}=${visitor}; ${ACQUISITION_COOKIE}=${session}`;
  const next = proxy(new NextRequest("https://baham-berim.ir/signin", { headers: { cookie } }));
  expect(next.cookies.getAll()).toEqual([]);
  const forwarded = new NextRequest("https://baham-berim.ir/signin", { headers: { cookie: next.headers.get("x-middleware-request-cookie") ?? "" } });
  expect(forwarded.cookies.get(ACQUISITION_COOKIE)?.value).toBe(session);
  const campaign = proxy(new NextRequest("https://baham-berim.ir/?utm_source=telegram&utm_campaign=winter", { headers: { cookie } }));
  expect(campaign.cookies.get(VISITOR_COOKIE)).toBeUndefined();
  expect(parseAcquisitionSession(campaign.cookies.get(ACQUISITION_COOKIE)?.value)?.acquisition.source).toBe("telegram");
  expect(campaign.headers.get("x-middleware-request-cookie")).toContain(visitor);
  const campaignOnly = proxy(new NextRequest("https://baham-berim.ir/?utm_campaign=spring", { headers: { cookie } }));
  expect(parseAcquisitionSession(campaignOnly.cookies.get(ACQUISITION_COOKIE)?.value)?.acquisition).toMatchObject({ source: null, campaign: "spring" });
});
