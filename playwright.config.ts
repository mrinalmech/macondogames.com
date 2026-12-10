import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against a production build, where preloading, the
// Content Security Policy, and caching behave as they do on the live site.
// The port is not 3000, so a dev server already running there is left alone.
const port = 3100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // One `next start` serves every worker. Past two, a busy machine slows its
  // page changes beyond the tests' waits, and the timing tests fail. CI runs
  // two as well.
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  // The chrome titles are checked in Firefox as well, where an exact fit once
  // wrapped "THE GOOD" onto two lines.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
  webServer: {
    // E2E_SKIP_BUILD=1 reuses the last build when only the tests changed.
    command: process.env.E2E_SKIP_BUILD
      ? `npx next start -p ${port}`
      : `npm run build && npx next start -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 10 * 60 * 1000,
    env: {
      // A placeholder measurement ID turns the cookie banner on, so consent
      // can be tested. The tests answer Google's requests themselves, so
      // nothing reaches Analytics. A real ID in .env.local is overridden.
      NEXT_PUBLIC_GA_ID: "G-E2ETEST000",
      // No message is ever emailed: the tests never submit a valid form,
      // and with no recipients the server refuses to send.
      CONTACT_TO: "",
    },
  },
});
