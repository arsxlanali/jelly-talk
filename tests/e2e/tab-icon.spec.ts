import type { Page } from "@playwright/test";
import type { CastId } from "@/features/characters/cast";
import { expect, test } from "./fixtures";

/** One icon link, and it is this friend's: with two, each browser would pick its own favourite. */
async function expectIcon(page: Page, id: CastId) {
  const icon = page.locator("head link[rel=icon]");
  await expect(icon).toHaveAttribute("href", new RegExp(`/${id}\\.[^/]+png$`));
  await expect(page.locator("link[rel=icon]")).toHaveCount(1);
}

test("the tab's icon follows the friend whose wall you scroll to", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas[data-stage]")).not.toHaveAttribute("data-stage", "starting");
  await expectIcon(page, "pip");
  for (const [name, id] of [
    ["Sterling", "sterling"],
    ["Bloop", "bloop"],
    ["Miso", "miso"],
  ] as const) {
    await page.getByRole("region", { name: new RegExp(`^${name}:`) }).scrollIntoViewIfNeeded();
    await expectIcon(page, id);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectIcon(page, "pip");
});

test("the tab's icon is the picked friend on the talk screen", async ({ page }) => {
  await page.goto("/talk/sterling");
  await expectIcon(page, "sterling");
  await page.getByRole("button", { name: "Next character" }).click();
  await expectIcon(page, "bloop");
});

test("the tab's icon is the friend a page is about, and Pip once you leave the stage", async ({
  page,
  request,
}) => {
  await page.goto("/plus?friend=bloop");
  await expectIcon(page, "bloop");
  await page
    .getByRole("link", { name: /privacy|what we keep/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expectIcon(page, "pip");
  // Before the stage mounts, and for crawlers: the browser's own request.
  expect((await request.get("/favicon.ico")).status()).toBe(200);
});
