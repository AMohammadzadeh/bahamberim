import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { config as proxyConfig, proxy } from "../proxy";
import { ACQUISITION_COOKIE, VISITOR_COOKIE, parseAcquisitionSession } from "./acquisition";

const settings = vi.hoisted(() => ({ enabled: true, appUrl: "https://baham-berim.ir" }));
vi.mock("./config", () => ({ config: { get productEvents() { return settings.enabled; }, get appUrl() { return settings.appUrl; } } }));
afterEach(() => { settings.enabled = true; settings.appUrl = "https://baham-berim.ir"; });

it("passes a new tagged visitor to the first render and sets protected first-party cookies", () => {
  const response = proxy(new NextRequest("https://baham-berim.ir/?utm_source=instagram&utm_campaign=autumn", { headers: { "x-request-id": "forged", "x-log-route": "/join/private-token" } }));
  const visitor = response.cookies.get(VISITOR_COOKIE);
  expect(visitor?.value).toMatch(/^[0-9a-f-]{36}$/);
  expect(visitor).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 7776000 });
  const acquisition = response.cookies.get(ACQUISITION_COOKIE)?.value;
  expect(parseAcquisitionSession(acquisition)?.acquisition).toMatchObject({ source: "instagram", campaign: "autumn", landingPath: "/" });
  expect(response.headers.get("x-middleware-request-cookie")).toContain(visitor?.value);
  const requestId = response.headers.get("x-request-id");
  expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
  expect(response.headers.get("x-middleware-request-x-request-id")).toBe(requestId);
  expect(response.headers.get("x-middleware-request-x-log-route")).toBe("/");
  expect(response.headers.get("x-middleware-override-headers")?.split(",")).toEqual(expect.arrayContaining(["cookie", "x-request-id", "x-log-route"]));
});

it("does not set tracking cookies when collection is off or on prefetches", () => {
  settings.enabled = false;
  const disabled = proxy(new NextRequest("https://baham-berim.ir/"));
  expect(disabled.cookies.getAll()).toEqual([]);
  expect(disabled.headers.get("x-middleware-request-x-request-id")).toBe(disabled.headers.get("x-request-id"));
  settings.enabled = true;
  for (const request of [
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

it("uses the configured public origin for Secure cookies and internal referrers behind TLS termination", () => {
  const response = proxy(new NextRequest("http://internal-app:3000/lists", {
    headers: { referer: "https://baham-berim.ir/l/private-list", "x-forwarded-proto": "http" },
  }));
  expect(response.cookies.get(VISITOR_COOKIE)).toMatchObject({ secure: true });
  expect(response.cookies.get(ACQUISITION_COOKIE)).toMatchObject({ secure: true });
  expect(parseAcquisitionSession(response.cookies.get(ACQUISITION_COOKIE)?.value)?.acquisition.referrerHost).toBeNull();
  settings.appUrl = "http://localhost:3000";
  const local = proxy(new NextRequest("http://localhost:3000/", { headers: { "x-forwarded-proto": "https" } }));
  expect(local.cookies.get(VISITOR_COOKIE)?.secure).toBe(false);
});

it("does not issue cookies to messaging link-preview fetchers", () => {
  for (const userAgent of ["WhatsApp/2.24.7.81 A", "facebookexternalhit/1.1", "Discordbot/2.0", "SkypeUriPreview Preview/0.5", "LinkedInBot/1.0", "Embedly/0.2", "vkShare/1.0"]) {
    expect(proxy(new NextRequest("https://baham-berim.ir/join/private-token", { headers: { "user-agent": userAgent } })).cookies.getAll()).toEqual([]);
  }
});

it("uses the Next matcher to exclude assets while allowing dots in non-final route segments", () => {
  for (const url of ["/_next/static/chunk.js", "/_next/image", "/icon.svg"]) {
    expect(unstable_doesMiddlewareMatch({ config: proxyConfig, nextConfig: {}, url })).toBe(false);
  }
  const url = "https://baham-berim.ir/join/a.b/x";
  expect(unstable_doesMiddlewareMatch({ config: proxyConfig, nextConfig: {}, url })).toBe(true);
  expect(proxy(new NextRequest(url)).cookies.get(VISITOR_COOKIE)).toBeDefined();
});

it("correlates API requests without issuing acquisition cookies", () => {
  for (const path of ["/api/health", "/api/cron/reminders", "/api/product-events/session"]) {
    expect(unstable_doesMiddlewareMatch({ config: proxyConfig, nextConfig: {}, url: path })).toBe(true);
    const response = proxy(new NextRequest(`https://baham-berim.ir${path}?utm_source=instagram`));
    expect(response.cookies.getAll()).toEqual([]);
    const requestId = response.headers.get("x-request-id");
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get("x-middleware-request-x-request-id")).toBe(requestId);
  }
});
