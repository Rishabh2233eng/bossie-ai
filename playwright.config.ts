import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_PORT ?? "3000";
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 60000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: external ?? "http://localhost:" + port, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: external
    ? undefined
    : { command: "npm run dev", url: "http://localhost:" + port, reuseExistingServer: true, timeout: 120000 },
});
