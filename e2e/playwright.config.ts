import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against a running stack (local docker compose, or the test environment): the tours site, the shop and the admin.
 * E2E_WEB_URL, E2E_SHOP_URL, E2E_ADMIN_URL, E2E_API_URL, and an Admin's E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (docs/standards/testing-and-quality.md#browser-tests).
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  // One at a time: the tests share one running stack and its data (stock, shipping zones).
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "report" }]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", locale: "en-GB" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
