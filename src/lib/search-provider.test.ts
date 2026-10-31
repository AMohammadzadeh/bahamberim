import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPlaceSearch } from "./search-provider";

describe("place search provider selection", () => {
  const fetcher = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PLACE_SEARCH_URL", undefined);
    vi.stubEnv("NESHAN_API_KEY", undefined);
    vi.stubEnv("NESHAN_SEARCH_API_KEY", undefined);
    vi.stubEnv("NESHAN_SEARCH", undefined);
    vi.stubEnv("DEV_PAGES", undefined);
    vi.stubEnv("MAIL_MODE", undefined);
    vi.stubGlobal("fetch", fetcher);
    fetcher.mockReset();
    fetcher.mockResolvedValue(Response.json({ features: [] }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("fails closed without a production provider and sends no HTTP requests", async () => {
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["https://photon.komoot.io", "https://PHOTON.KOMOOT.IO:443/", "https://other.komoot.io", "https://komoot.io.", "fake", "not-a-url", "ftp://photon.example"])(
    "fails closed for an unsafe production Photon URL: %s", async (url) => {
      vi.stubEnv("PLACE_SEARCH_URL", url);
      const provider = getPlaceSearch();
      await expect(provider.search("کافه")).rejects.toMatchObject({ code: "unavailable" });
      await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toBeNull();
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it("uses explicit Photon for search and reverse, ahead of Neshan settings", async () => {
    vi.stubEnv("PLACE_SEARCH_URL", " http://photon:2322/ ");
    vi.stubEnv("NESHAN_API_KEY", "service.test");
    vi.stubEnv("NESHAN_SEARCH_API_KEY", "search.test");
    vi.stubEnv("NESHAN_SEARCH", "1");
    fetcher.mockImplementation(async () => Response.json({ features: [{
      geometry: { coordinates: [51.4, 35.7] },
      properties: { name: "کافه", city: "تهران" },
    }] }));
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).resolves.toMatchObject([{ name: "کافه", lat: 35.7, lng: 51.4 }]);
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toEqual({ label: "کافه", city: "تهران" });
    expect(fetcher.mock.calls.map(([url]) => new URL(String(url)).origin)).toEqual([
      "http://photon:2322", "http://photon:2322",
    ]);
  });

  it("uses activated Neshan search and reverse with the server key", async () => {
    vi.stubEnv("NESHAN_API_KEY", "service.test");
    vi.stubEnv("NESHAN_SEARCH", "1");
    fetcher.mockResolvedValueOnce(Response.json({ items: [{ title: "کافه", location: { x: 51.4, y: 35.7 } }] }));
    fetcher.mockResolvedValueOnce(Response.json({ status: "OK", formatted_address: "ونک", city: "تهران" }));
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).resolves.toMatchObject([{ name: "کافه", lat: 35.7, lng: 51.4 }]);
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toEqual({ label: "ونک", city: "تهران" });
    expect(fetcher.mock.calls.map(([url, init]) => ({
      endpoint: new URL(String(url)).origin + new URL(String(url)).pathname,
      key: new Headers(init?.headers).get("Api-Key"),
    }))).toEqual([
      { endpoint: "https://api.neshan.org/v3/search", key: "service.test" },
      { endpoint: "https://api.neshan.org/v5/reverse", key: "service.test" },
    ]);
  });

  it("keeps Neshan reverse available while production search is not activated", async () => {
    vi.stubEnv("NESHAN_API_KEY", "service.test");
    vi.stubEnv("NESHAN_SEARCH", "0");
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(Response.json({ status: "OK", formatted_address: "ونک", city: "تهران" }));
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toEqual({ label: "ونک", city: "تهران" });
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("https://api.neshan.org/v5/reverse?");
  });

  it("uses separate credentials for search and reverse lookup", async () => {
    vi.stubEnv("NESHAN_API_KEY", "reverse.test");
    vi.stubEnv("NESHAN_SEARCH_API_KEY", " search.test ");
    vi.stubEnv("NESHAN_SEARCH", "1");
    fetcher.mockResolvedValueOnce(Response.json({ items: [{ title: "کافه", location: { x: 51.4, y: 35.7 } }] }));
    fetcher.mockResolvedValueOnce(Response.json({ status: "OK", formatted_address: "ونک" }));
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).resolves.toMatchObject([{ name: "کافه" }]);
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toMatchObject({ label: "ونک" });
    expect(fetcher.mock.calls.map(([, init]) => new Headers(init?.headers).get("Api-Key")))
      .toEqual(["search.test", "reverse.test"]);
  });

  it("supports a search-only key without using it for reverse lookup", async () => {
    vi.stubEnv("NESHAN_SEARCH_API_KEY", "search.test");
    vi.stubEnv("NESHAN_SEARCH", "1");
    fetcher.mockResolvedValueOnce(Response.json({ items: [] }));
    const provider = getPlaceSearch();
    await expect(provider.search("کافه")).resolves.toEqual([]);
    await expect(provider.reverse({ lat: 35.7, lng: 51.4 })).resolves.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get("Api-Key")).toBe("search.test");
  });

  it("does not activate search just because a separate key is present", async () => {
    vi.stubEnv("NESHAN_SEARCH_API_KEY", "search.test");
    await expect(getPlaceSearch().search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["", "   "])("falls back to the existing service key for a blank search key: %s", async (key) => {
    vi.stubEnv("NESHAN_API_KEY", "service.test");
    vi.stubEnv("NESHAN_SEARCH_API_KEY", key);
    vi.stubEnv("NESHAN_SEARCH", "1");
    await getPlaceSearch().search("کافه");
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get("Api-Key")).toBe("service.test");
  });

  it("does not fall back to the demo when an activated provider fails", async () => {
    vi.stubEnv("NESHAN_API_KEY", "service.test");
    vi.stubEnv("NESHAN_SEARCH", "1");
    fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(getPlaceSearch().search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("https://api.neshan.org/v3/search?");
  });

  it.each([undefined, "", "   "])("fails closed without a key even when Neshan is enabled: %s", async (key) => {
    vi.stubEnv("NESHAN_SEARCH", "1");
    vi.stubEnv("NESHAN_API_KEY", key);
    vi.stubEnv("PLACE_SEARCH_URL", "   ");
    await expect(getPlaceSearch().search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["development", "test"])("retains the demo default in %s", async (environment) => {
    vi.stubEnv("NODE_ENV", environment);
    await expect(getPlaceSearch().search("کافه")).resolves.toEqual([]);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("https://photon.komoot.io/api?");
  });

  it("fails closed in an unspecified environment", async () => {
    vi.stubEnv("NODE_ENV", undefined);
    await expect(getPlaceSearch().search("کافه")).rejects.toMatchObject({ code: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("preserves explicit offline fixtures for production-mode E2E runs", async () => {
    vi.stubEnv("DEV_PAGES", "1");
    vi.stubEnv("MAIL_MODE", "mock");
    vi.stubEnv("PLACE_SEARCH_URL", "fake");
    const provider = getPlaceSearch();
    await expect(provider.search("نادری")).resolves.toMatchObject([{ name: "کافه نادری" }]);
    await expect(provider.reverse({ lat: 35.7045, lng: 51.4153 })).resolves.toEqual({ label: "جمهوری", city: "تهران" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
