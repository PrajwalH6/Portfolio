import { defineConfig } from "@playwright/test";
const origin = "http://127.0.0.1:4179";
export default defineConfig({
  testDir: "tests/e2e",
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: origin,
    trace: "retain-on-failure",
    ...(process.env.PLAYWRIGHT_CHANNEL
      ? { channel: process.env.PLAYWRIGHT_CHANNEL }
      : {}),
  },
  webServer: {
    command: "node scripts/dev.js --isolated",
    env: {
      APP_URL: origin,
      PORT: "4179",
      ADMIN_EMAIL: "browser-admin@example.test",
      ADMIN_PASSWORD: "browser-fixture-password",
      GITHUB_CONTENT_TOKEN: "",
    },
    url: origin,
    timeout: 90_000,
    reuseExistingServer: false,
  },
  workers: 2,
});
