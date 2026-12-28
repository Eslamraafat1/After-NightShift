import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const url = `http://localhost:${PORT}`;
/** Runs against the production build with its own database, so it never touches development data. */
export default defineConfig({
  testDir: "tests/e2e", outputDir: "test-results", fullyParallel: true, workers: 3, retries: 0, timeout: 90_000, expect: { timeout: 8000 },
  reporter: [["list"]],
  use: { baseURL: url, screenshot: "only-on-failure", ...devices["Desktop Chrome"] },
  webServer: {
    command: "tsx scripts/setup.ts --basic && next start -p 3100", url: `${url}/api/v1/categories`, reuseExistingServer: false, timeout: 90_000, stdout: "ignore",
    env: { PGLITE_DIR: ".data/e2e", LOCAL_DEMO: "1", NEXT_PUBLIC_SITE_URL: url, DATABASE_URL: "" },
  },
});
