import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { CRAWLABLE_NOINDEX_ROUTES, DISALLOWED_ROUTES, NOINDEX_HEADER, noindexSources } from "./crawling";

/** Reads the two generated files fresh, because the address is read from the environment on import. */
async function generate(appUrl: string) {
  vi.resetModules();
  vi.stubEnv("APP_URL", appUrl);
  const [robots, sitemap] = await Promise.all([import("@/app/robots"), import("@/app/sitemap")]);
  return { robots: robots.default(), sitemap: sitemap.default() };
}

afterEach(() => vi.unstubAllEnvs());

/** Does this robots.txt rule (a path prefix) cover the URL? */
const covers = (rule: string, path: string) => path.startsWith(rule);

describe("robots.txt", () => {
  it("points at the sitemap on the configured address", async () => {
    const { robots } = await generate("https://example.test");
    expect(robots.sitemap).toBe("https://example.test/sitemap.xml");
  });

  it("blocks private pages but leaves the welcome page open", async () => {
    const { robots } = await generate("https://example.test");
    expect(robots.rules).toEqual({ userAgent: "*", allow: "/", disallow: DISALLOWED_ROUTES });
    for (const path of ["/inbox", "/lists", "/lists/new", "/l/1", "/p/1/edit", "/profile", "/api/health", "/dev/emails", "/signin/code", "/onboarding/name"]) {
      expect(DISALLOWED_ROUTES.some((rule) => covers(rule, path)), path).toBe(true);
    }
    expect(DISALLOWED_ROUTES.some((rule) => covers(rule, "/"))).toBe(false);
  });

  it("never fetches the unsubscribe link, because opening it turns an email off", () => {
    expect(DISALLOWED_ROUTES.some((rule) => covers(rule, "/unsubscribe?u=1&kind=added&k=secret"))).toBe(true);
  });

  it("lets crawlers reach invite links, or they could never see the noindex that keeps them out of results", () => {
    expect(DISALLOWED_ROUTES.some((rule) => covers(rule, "/join/some-token"))).toBe(false);
  });

  it("does not swallow future public pages with a short prefix", () => {
    for (const path of ["/privacy", "/terms", "/pricing", "/landing", "/about"]) {
      expect(DISALLOWED_ROUTES.some((rule) => covers(rule, path)), path).toBe(false);
    }
  });
});

describe("sitemap", () => {
  it("lists only the welcome page", async () => {
    const { sitemap } = await generate("https://example.test");
    expect(sitemap).toEqual([{ url: "https://example.test/" }]);
  });
});

describe("noindex header", () => {
  it("covers every private route and is sent by next.config", async () => {
    const sources = noindexSources();
    for (const source of ["/join/:path*", "/l/:path*", "/lists/:path*", "/p/:path*", "/profile/:path*", "/api/:path*", "/dev/:path*", "/signin/:path*", "/onboarding/:path*", "/unsubscribe/:path*"]) {
      expect(sources).toContain(source);
    }
    const headers = await nextConfig.headers!();
    for (const source of sources) {
      const rule = headers.find((h) => h.source === source);
      expect(rule?.headers, source).toContainEqual({ key: "X-Robots-Tag", value: NOINDEX_HEADER });
    }
  });

  it("is not sent on the welcome page", () => {
    expect(noindexSources().some((source) => source === "/" || source === "/:path*")).toBe(false);
  });

  it("also forbids following links, so a token inside a sign-in link on an invite page is not discovered", () => {
    expect(NOINDEX_HEADER).toBe("noindex, nofollow");
  });
});

describe("the route list", () => {
  it("has a decision for every folder in src/app, so a new route cannot go public by accident", () => {
    const appDir = join(process.cwd(), "src", "app");
    const folders = readdirSync(appDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "actions") // server actions, not a route
      .map((entry) => entry.name);
    const decided = [...DISALLOWED_ROUTES, ...CRAWLABLE_NOINDEX_ROUTES].map((route) => route.split("/")[1]);
    expect(folders.filter((folder) => !decided.includes(folder))).toEqual([]);
  });
});
