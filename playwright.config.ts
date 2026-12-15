import { defineConfig, devices } from "@playwright/test";

/**
 * E2E runs against the static export: `npm run build` first (without PAGES_BASE_PATH, so the
 * site is served from the root), then `npm run test:e2e`.
 */
const PORT = 3201;

const mobile = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 };

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 20_000, toHaveScreenshot: { maxDiffPixelRatio: 0.03 } },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "mobile", use: { ...mobile, baseURL: `http://localhost:${PORT}` } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${PORT}` } },
  ],
  webServer: {
    command: `node scripts/serve-out.mjs ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
  },
});
