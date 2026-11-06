import { defineConfig, devices } from "@playwright/test";

// Each worktree gets its own port, so two checkouts can run e2e at once (the server refuses to reuse
// a running one). Stable per path: 3100 + hash(cwd) in 0..99. E2E_PORT still overrides.
function portFor(cwd: string): string {
  let h = 0;
  for (const c of cwd) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return String(3100 + (h % 100));
}
const port = process.env.E2E_PORT ?? portFor(process.cwd());
process.env.E2E_PORT = port; // scripts/e2e-server.mjs reads it from the inherited environment

export default defineConfig({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    // a phone-sized screen, like the Figma designs
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
    locale: "fa-IR",
    timezoneId: "Asia/Tehran",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: `http://localhost:${port}/api/health`,
    timeout: 600_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
