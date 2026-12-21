import { defineConfig, devices } from "@playwright/test";
import { ANALYTICS_HOST } from "./tests/e2e/posthog";

const port = 3100;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    // A fake mic for call tests; it is only used where a test grants the microphone permission.
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // Against a deployed URL (E2E_BASE_URL) no local server is started.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${port}`,
        url: baseURL,
        // Next bakes these into the build, over any .env.local: tests never reach the real project. Run with
        // E2E_POSTHOG_KEY="" to check the app with analytics off.
        env: {
          NEXT_PUBLIC_POSTHOG_KEY: process.env.E2E_POSTHOG_KEY ?? "phc_e2e",
          NEXT_PUBLIC_POSTHOG_HOST: ANALYTICS_HOST,
        },
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
