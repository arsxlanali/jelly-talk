import { expect, test as base } from "@playwright/test";
import { ANALYTICS_HOST } from "./posthog";

/**
 * Every page asks `/api/plan` what to show locked. E2E runs without Supabase (CI has no credentials), so the plan
 * is answered here: Free, with minutes left, unless a test registers its own route (Playwright uses the route registered last).
 */
export const test = base.extend({
  page: async ({ page }, run) => {
    await page.route("**/api/account", (route) => route.fulfill({ json: { status: "guest" } }));
    await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "free" } }));
    await page.route("**/api/voice/minutes", (route) => route.fulfill({ json: { minutes: null } }));
    await page.route(`${ANALYTICS_HOST}/**`, (route) => route.fulfill({ json: { status: 1 } }));
    await run(page);
  },
});

export { expect };
