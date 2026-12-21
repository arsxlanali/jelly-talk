import { expect, test as base } from "@playwright/test";

/**
 * Every page asks `/api/plan` what to show locked. E2E runs without Supabase (CI has no credentials), so the plan
 * is answered here: Free unless a test registers its own route (Playwright uses the route registered last).
 */
export const test = base.extend({
  page: async ({ page }, run) => {
    await page.route("**/api/account", (route) => route.fulfill({ json: { status: "guest" } }));
    await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "free" } }));
    await run(page);
  },
});

export { expect };
