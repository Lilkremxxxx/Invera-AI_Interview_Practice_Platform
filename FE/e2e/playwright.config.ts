import { defineConfig } from "@playwright/test";

// Not the config next to package.json: that one runs e2e/smoke against a live stack.
const baseURL = "http://127.0.0.1:4390";

export default defineConfig({
  testDir: ".",
  testIgnore: "smoke/**",
  outputDir: "../test-results/run",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 3,
  // Room for a busy machine: with the CPU slowed down 8 times a page needs 7 seconds to show its data.
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { outputFolder: "../test-results/report", open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 } } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  // Never reuse a server: it could be serving the build of another checkout.
  webServer: { command: "node server.mjs", url: baseURL, reuseExistingServer: false },
});
