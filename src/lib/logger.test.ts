import { withRequestLogging } from "./request-log";
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { logger } from "./logger";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { getDb } from "./db";
import { GET as health } from "../app/api/health/route";

vi.mock("./db", () => ({ getDb: vi.fn() }));

// Replace Next's request entry point; proxy, correlation headers, logger and stdout are real.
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
      expect(group.map((r) => r.message)).toEqual(route === "/api/health" ? ["started", "finished"] : ["request received", "started", "finished"]);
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

it("redacts Drizzle query parameters while retaining the error, stack and cause", () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  const cause = new Error("database unavailable");
  logger.error("action failed", { error: new DrizzleQueryError("insert into places values ($1, $2)", ["Maryam", "Cafe Naderi"], cause) });
  expect(out).toHaveBeenCalledTimes(1);
  const line = String(out.mock.calls[0][0]);
  expect(line).not.toMatch(/Maryam|Cafe Naderi/);
  expect(JSON.parse(line).fields.error).toMatchObject({
    params: "[Filtered]",
    message: expect.stringContaining("params: [Filtered]"),
    stack: expect.stringContaining("logger.test.ts:"),
    cause: { message: "database unavailable" },
  });
});

it("logs a failed health probe once with the response request ID", async () => {
  const out = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.mocked(getDb).mockRejectedValueOnce(new Error("database unavailable"));
  const response = proxy(new NextRequest("https://example.invalid/api/health"));
  const forwarded = new Headers({
    "x-request-id": response.headers.get("x-middleware-request-x-request-id") ?? "",
    "x-log-route": response.headers.get("x-middleware-request-x-log-route") ?? "",
  });
  const result = await requestHeaders.run(forwarded, health);
  expect(result.status).toBe(503);
  expect(await result.json()).toEqual({ ok: false });
  expect(out).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(out.mock.calls[0][0]))).toMatchObject({
    level: "error", message: "health check failed", requestId: response.headers.get("x-request-id"), route: "/api/health",
    fields: { error: { message: "database unavailable" } },
  });
});
