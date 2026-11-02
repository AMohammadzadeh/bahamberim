import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // each test file builds its own in-memory database. Half the cores, at most four: PGlite in
    // 16 parallel forks runs a 32 GB machine out of memory, and four forks on the 4-core CI runner
    // make the 10 s setup hooks time out. The runner keeps running two, as before.
    maxWorkers: Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2))),
    testTimeout: 30_000,
  },
});
