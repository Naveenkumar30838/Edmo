import { defineConfig } from "@playwright/test";

const frontendUrl = "http://localhost:4319";
const apiUrl = "http://127.0.0.1:4320";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.js",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: frontendUrl,
    channel: process.env.BROWSER_CHANNEL || undefined,
    screenshot: "only-on-failure"
  },
  webServer: [
    {
      command: "node Backend/index.js",
      env: {
        PORT: "4320",
        HOST: "127.0.0.1",
        FRONTEND_URL: frontendUrl,
        OPENROUTER_API_KEY: "",
        MONGODB_URI: "mongodb://127.0.0.1:27017/edmo_browser_test"
      },
      url: apiUrl + "/api/session"
    },
    {
      command: "npm run build -w frontend -- --outDir ../test-results/site && " +
        "npm exec -w frontend -- vite preview --outDir ../test-results/site --host localhost --port 4319 --strictPort",
      env: { VITE_BASE_URL: apiUrl },
      url: frontendUrl
    }
  ]
});
