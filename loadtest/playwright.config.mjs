import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./browser",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120000,
  use: { trace: "off", screenshot: "off", video: "off", serviceWorkers: "block", ignoreHTTPSErrors: false },
  reporter: [
    ["line"],
    [
      "json",
      {
        outputFile: process.env.LT_RESULTS_DIR ? `${process.env.LT_RESULTS_DIR}/browser.json` : "results/browser.json",
      },
    ],
  ],
  projects: [
    { name: "readonly", testMatch: "readonly.spec.mjs" },
    { name: "isolated", testMatch: ["isolated.spec.mjs", "api-read.spec.mjs"] },
  ],
});
