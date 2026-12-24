import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against the development server, starting one if needed. To test a site
 * that is already running, such as a production build, set E2E_BASE_URL.
 */
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: external ?? "http://localhost:3000",
    // The Chrome already on this computer, so there is no browser to download.
    ...devices["Desktop Chrome"],
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: external
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000/analyzer", reuseExistingServer: true, timeout: 60_000 },
});
