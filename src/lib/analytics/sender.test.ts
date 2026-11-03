import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEvent } from "./events";
import { plausibleConfig, prepareSend } from "./sender";

const ENV = { PLAUSIBLE_HOST: "https://stats.example.com/", PLAUSIBLE_DOMAIN: "baham-berim.ir" };
const BROWSER = new Headers({ "user-agent": "Mozilla/5.0 Phone", "x-forwarded-for": "198.51.100.1, 203.0.113.9" });
const EVENT = buildEvent("place_added", { method: "link", email: "sara@example.com" }, "/l/list-1/add/form");

afterEach(() => vi.unstubAllGlobals());

function stubFetch(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("the Plausible config", () => {
  it("needs both a valid host and a domain", () => {
    expect(plausibleConfig(ENV)).toEqual({ host: "https://stats.example.com", domain: "baham-berim.ir" });
    expect(plausibleConfig({})).toBeNull();
    expect(plausibleConfig({ PLAUSIBLE_HOST: ENV.PLAUSIBLE_HOST })).toBeNull();
    expect(plausibleConfig({ PLAUSIBLE_DOMAIN: ENV.PLAUSIBLE_DOMAIN })).toBeNull();
    expect(plausibleConfig({ ...ENV, PLAUSIBLE_HOST: "not a url" })).toBeNull();
    expect(plausibleConfig({ ...ENV, PLAUSIBLE_HOST: "ftp://stats.example.com" })).toBeNull();
  });
});

describe("sending an event", () => {
  it("posts the Events API body with the visitor's own browser and address", async () => {
    const fetchMock = stubFetch(async () => new Response("{}", { status: 202 }));

    await prepareSend(EVENT, BROWSER, ENV)?.();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://stats.example.com/api/event");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("user-agent")).toBe("Mozilla/5.0 Phone");
    expect(new Headers(init.headers).get("x-forwarded-for")).toBe("203.0.113.9");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({
      domain: "baham-berim.ir",
      name: "place_added",
      url: "https://baham-berim.ir/l/_id_/add/form",
      props: { method: "link" },
    });
  });

  it("sends nothing and prepares nothing without config", () => {
    const fetchMock = stubFetch(async () => new Response());
    expect(prepareSend(EVENT, BROWSER, {})).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing when the visitor cannot be told apart, rather than count everyone as the server", () => {
    expect(prepareSend(EVENT, new Headers({ "x-forwarded-for": "203.0.113.9" }), ENV)).toBeNull();
    expect(prepareSend(EVENT, new Headers({ "user-agent": "Phone" }), ENV)).toBeNull();
    expect(prepareSend(EVENT, new Headers({ "user-agent": "Phone", "x-forwarded-for": "unknown" }), ENV)).toBeNull();
  });

  it("ignores x-real-ip, which a client can write past a proxy that does not set it", async () => {
    const fetchMock = stubFetch(async () => new Response());
    await prepareSend(EVENT, new Headers({ "user-agent": "Phone", "x-real-ip": "2001:db8::1", "x-forwarded-for": "203.0.113.9" }), ENV)?.();
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("x-forwarded-for")).toBe("203.0.113.9");
  });

  it("never throws when Plausible is down", async () => {
    stubFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(prepareSend(EVENT, BROWSER, ENV)?.()).resolves.toBeUndefined();
  });

  it("gives up by itself when Plausible hangs", async () => {
    let signal: AbortSignal | null | undefined;
    stubFetch((_url, init) => {
      signal = init.signal;
      return new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    });
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementationOnce(() => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("timed out", "TimeoutError")), 5);
      return controller.signal;
    });

    await expect(prepareSend(EVENT, BROWSER, ENV)?.()).resolves.toBeUndefined();
    expect(signal?.aborted).toBe(true);
    expect(timeout).toHaveBeenCalledWith(2000);
    timeout.mockRestore();
  });
});
