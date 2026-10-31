import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each([undefined, "", "https://tiles.example/{z}/{x}/{y}.png"])(
  "loads real Next config with tile build argument %s", async (tileUrl) => {
    vi.stubEnv("NEXT_PUBLIC_TILE_URL", tileUrl);
    vi.resetModules();
    const { default: config } = await import("../../next.config");
    const rules = await config.headers?.();
    const csp = rules?.find((rule) => rule.source === "/:path*")?.headers.find((header) => header.key === "Content-Security-Policy-Report-Only")?.value;
    expect(csp).toContain(tileUrl ? "https://tiles.example" : "https://tile.openstreetmap.org");
  },
);
