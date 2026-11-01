import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // each test file builds its own in-memory database; PGlite in 16 parallel forks runs a
    // 32 GB machine out of memory, and the CI runner has 4 cores anyway
    maxWorkers: 4,
    testTimeout: 30_000,
  },
});
