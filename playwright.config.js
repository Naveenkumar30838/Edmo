import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.js",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:4319",
    channel: process.env.BROWSER_CHANNEL || undefined,
    screenshot: "only-on-failure"
  },
  webServer: {
    command: "node Backend/index.js",
    env: { PORT: "4319", MONGODB_URI: "mongodb://127.0.0.1:27017/edmo_browser_test" },
    url: "http://127.0.0.1:4319"
  }
});
