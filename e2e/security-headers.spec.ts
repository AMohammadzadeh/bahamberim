import { expect, test } from "@playwright/test";

test("security headers cover pages, redirects, APIs, missing pages and assets in production", async ({ request }) => {
  const signin = await request.get("/signin");
  const scripts = Array.from((await signin.text()).matchAll(/src="(\/_next\/static\/[^"?]+\.js)"/g), (match) => match[1]);
  expect(scripts.length, "a real built JavaScript asset").toBeGreaterThan(0);
  const routes = [
    { path: "/", status: 200 },
    { path: "/signin", status: 200 },
    { path: "/lists", status: 307 },
    { path: "/api/health", status: 200 },
    { path: "/not-a-real-page", status: 404 },
    { path: "/icons/icon-192.png", status: 200 },
    { path: "/maplibre/maplibre-gl-worker.mjs", status: 200 },
    { path: "/maplibre/maplibre-gl-shared.mjs", status: 200 },
    { path: "/sw.js", status: 200 },
    ...scripts.slice(0, 1).map((path) => ({ path, status: 200 })),
  ];
  for (const { path, status } of routes) {
    for (const method of ["GET", "HEAD"]) {
      // HTML-limited bots receive a buffered HTTP redirect; normal browsers can
      // receive Next's streaming meta redirect with a 200 status instead.
      const response = await request.fetch(path, { method, maxRedirects: 0, headers: { "User-Agent": "Slackbot" } });
      expect(response.status(), `${method} ${path}`).toBe(status);
      const headers = response.headers();
      expect(headers["strict-transport-security"], path).toBe("max-age=31536000");
      expect(headers["x-content-type-options"], path).toBe("nosniff");
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
      expect(headers["x-frame-options"], path).toBe("DENY");
      expect(headers["content-security-policy-report-only"], path).toContain("frame-ancestors 'none'");
      if (path === "/sw.js") {
        expect(headers["content-security-policy"]).toBe("default-src 'self'; script-src 'self'");
        expect(headers["cache-control"]).toBe("no-cache, no-store, must-revalidate");
        expect(headers["content-type"]).toContain("application/javascript");
      } else {
        expect(headers["content-security-policy"], path).toBeUndefined();
      }
      if (path.startsWith("/_next/static/")) {
        expect(headers["cache-control"]).toContain("immutable");
        expect(headers["content-type"]).toMatch(/javascript/);
      }
      if (path.startsWith("/maplibre/")) expect(headers["content-type"]).toMatch(/javascript/);
    }
  }
});

test("report-only CSP permits the app's map providers and worker strategies", async ({ request }) => {
  const response = await request.get("/signin");
  const policy = response.headers()["content-security-policy-report-only"];
  expect(policy).toBeDefined();
  const directives = new Map(policy.split(";").map((directive) => {
    const [name, ...sources] = directive.trim().split(/\s+/);
    return [name, sources];
  }));
  expect(directives.get("default-src")).toEqual(["'self'"]);
  expect(directives.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
  expect(directives.get("style-src")).toEqual(["'self'", "'unsafe-inline'"]);
  expect(directives.get("worker-src")).toEqual(["'self'", "blob:"]);
  expect(directives.get("child-src")).toEqual(["'self'", "blob:"]);
  for (const directive of ["connect-src", "img-src"]) {
    expect(directives.get(directive)).toEqual(expect.arrayContaining([
      "'self'", "blob:", "https://tile.openstreetmap.org", "https://static.neshan.org", "https://api.neshan.org",
    ]));
    expect(directives.get(directive)).not.toContain("https:");
    expect(directives.get(directive)).not.toContain("*");
  }
  expect(directives.get("img-src")).toContain("data:");
  expect(directives.get("object-src")).toEqual(["'none'"]);
  expect(directives.get("base-uri")).toEqual(["'self'"]);
  expect(directives.get("form-action")).toEqual(["'self'"]);
  expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
});
