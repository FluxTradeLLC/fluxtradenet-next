import { defineConfig, devices } from "@playwright/test";
import { CONSENT_KEY } from "./lib/cookie-consent";

/**
 * Runs against the development server, starting one if needed. To test a site
 * that is already running, such as a production build, set E2E_BASE_URL.
 */
const external = process.env.E2E_BASE_URL;
const baseURL = external ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    // The cookie question is already answered, so its banner covers nothing.
    storageState: {
      cookies: [],
      origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: CONSENT_KEY, value: "denied" }] }],
    },
    // The Chrome already on this computer, so there is no browser to download.
    ...devices["Desktop Chrome"],
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: external
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000/analyzer", reuseExistingServer: true, timeout: 60_000 },
});
