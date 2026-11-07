import { createHash } from "node:crypto";
import { test as base } from "@playwright/test";

export * from "@playwright/test";

// The direct test server trusts one forwarded address, just as it trusts the proxy in production.
// Give each test attempt a documentation-only IPv6 address so the real limiter stays test-local.
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide, info) => {
    const hash = createHash("sha256").update([info.testId, info.repeatEachIndex, info.retry].join(":")).digest("hex");
    const suffix = Array.from({ length: 6 }, (_, i) => hash.slice(i * 4, (i + 1) * 4)).join(":");
    await provide({ ...extraHTTPHeaders, "x-forwarded-for": "2001:db8:" + suffix });
  },
});
