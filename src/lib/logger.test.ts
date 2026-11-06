import { withRequestLogging } from "./request-log";
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { logger } from "./logger";

// Only Next's request entry point is replaced. Proxy, correlation headers, logger and stdout are real.
const requestHeaders = new AsyncLocalStorage<Headers>();
vi.mock("next/headers", () => ({ headers: async () => {
  const headers = requestHeaders.getStore();
  if (!headers) throw new Error("outside a request");
  return headers;
} }));

afterEach(() => vi.restoreAllMocks());

describe("request log correlation", () => {
  it("shares an ID across awaited work in one request and isolates two interleaved requests", async () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    async function request(path: string) {
      const response = proxy(new NextRequest(`https://example.invalid${path}`, { headers: { "x-request-id": "attacker", "x-log-route": "sara@example.com" } }));
      const id = response.headers.get("x-request-id");
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      const forwarded = new Headers({
        "x-request-id": response.headers.get("x-middleware-request-x-request-id") ?? "",
        "x-log-route": response.headers.get("x-middleware-request-x-log-route") ?? "",
      });
      await requestHeaders.run(forwarded, () => withRequestLogging(async () => {
        await logger.info("started");
        await new Promise((resolve) => setTimeout(resolve, 5));
        await logger.warn("finished");
      }));
      return id;
    }
    const [first, second] = await Promise.all([request("/signin"), request("/api/health")]);
    expect(first).not.toBe(second);
    const records = out.mock.calls.map(([line]) => JSON.parse(String(line)));
    for (const [id, route] of [[first, "/signin"], [second, "/api/health"]]) {
      const group = records.filter((r) => r.requestId === id);
      expect(group.map((r) => r.message)).toEqual(["request received", "started", "finished"]);
      expect(group.every((r) => r.route === route)).toBe(true);
    }
  });

  it.each(["/join/privateInvite?code=48213", "/l/privateList/add", "/p/privatePlace/edit", "/sara%40example.com"])('logs only a route template for %s', (path) => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    proxy(new NextRequest(`https://example.invalid${path}`));
    expect(out).toHaveBeenCalledTimes(1);
    const line = String(out.mock.calls[0][0]);
    expect(line).not.toMatch(/privateInvite|48213|privateList|privatePlace|sara/);
  });

  it("preserves slash redirects and returns their request ID", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const response = proxy(new NextRequest("https://example.invalid/api/health/?probe=1"));
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("https://example.invalid/api/health?probe=1");
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("logs outside a request and ignores malformed correlation headers without failing the caller", async () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(withRequestLogging(async () => logger.error("background task"))).resolves.toBeUndefined();
    await requestHeaders.run(new Headers({ "x-request-id": "sara@example.com", "x-log-route": "/join/private" }), () => withRequestLogging(async () => logger.info("invalid context")));
    for (const [line] of out.mock.calls) expect(JSON.parse(String(line))).toMatchObject({ requestId: null, route: null });
    out.mockImplementation(() => { throw new Error("stdout gone"); });
    await expect(withRequestLogging(async () => logger.error("failure"))).resolves.toBeUndefined();
  });
});
