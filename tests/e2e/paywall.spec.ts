import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const plusPlan = (page: Page) =>
  page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));

test("a locked friend leads to the paywall, where yearly is picked first and the small print follows the plan", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/talk/sterling");
  await page.getByRole("link", { name: "Unlock Sterling" }).click();
  await expect(page).toHaveURL(/\/plus\?from=locked&friend=sterling$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Let Sterling out.");

  await expect(page.getByRole("radio", { name: /Yearly/ })).toBeChecked();
  // The real date of the first charge, from the browser's clock, and no reminder we don't send.
  const smallPrint = page.getByText(/^Nothing to pay today\. Free until \d{1,2} \w+, then \$59\.99 a year\./);
  await expect(smallPrint).toContainText(
    "Cancel before then and you pay nothing; cancel any time from this page.",
  );
  await expect(page.getByText(/reminder/)).toHaveCount(0);
  await page.getByText("Monthly").click();
  await expect(page.getByText(/then \$12\.99 a month\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Start 7 days free" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("with Plus, the paywall offers to manage or cancel it, and says so when billing won't open", async ({
  page,
}) => {
  await plusPlan(page);
  await page.goto("/plus?billing=failed");
  await expect(page.getByRole("status")).toHaveText("Couldn’t open billing. Try again in a moment.");
  await expect(page.getByRole("button", { name: "Manage or cancel Plus" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Start 7 days free" })).toHaveCount(0);
});

test("coming back from Stripe without paying says nothing was charged", async ({ page }) => {
  await page.goto("/plus?cancelled=1");
  await expect(page.getByRole("status")).toHaveText("Checkout closed. Nothing was charged.");
});

test("the welcome screen waits for the webhook, then lets Sterling out", async ({ page }) => {
  const errors = collectErrors(page);
  let plus = false;
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: plus ? "plus" : "free" } }));
  await page.goto("/plus/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Unlocking Sterling…");
  // The redirect alone grants nothing: only when the server says Plus does the screen change.
  plus = true;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sterling’s in.");
  await expect(page.getByRole("link", { name: "Talk to Sterling" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("with Plus, a friend who can't take calls yet says so instead of asking for money", async ({ page }) => {
  await plusPlan(page);
  await page.goto("/talk/bloop");
  await expect(page.getByText("Bloop is still learning their lines.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Unlock/ })).toHaveCount(0);
});
