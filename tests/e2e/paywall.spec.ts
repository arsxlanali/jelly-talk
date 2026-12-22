import type { Page } from "@playwright/test";
import {
  formatUsd,
  FREE_CALL_SECONDS,
  PLUS_CALL_SECONDS,
  PLUS_SECONDS_PER_DAY,
  PLUS_SECONDS_PER_MONTH,
  plusPlans,
} from "../../src/features/billing/plans";
import { expect, test } from "./fixtures";

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** While /plus streams in, its fallback and the page are both there for a moment: wait until one is left. */
const streamedIn = (page: Page) => expect(page.locator("canvas[data-stage]")).toHaveCount(1);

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
  await expect(page.getByRole("status").filter({ hasText: "Couldn’t open billing" })).toHaveText(
    "Couldn’t open billing. Try again in a moment.",
  );
  await expect(page.getByRole("button", { name: "Manage or cancel Plus" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Start 7 days free" })).toHaveCount(0);
});

test("the pricing page sets Free and Plus side by side, with the limits the calls use", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/plus");
  await expect(page).toHaveTitle("Pricing · Jelly Talk");
  await streamedIn(page);
  const table = page.getByRole("table", { name: "Free and Plus, side by side" });
  const row = (about: string) =>
    table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: about }) });
  await expect(row("Price")).toContainText(formatUsd(plusPlans.yearly.priceUsd));
  await expect(row("Price")).toContainText(formatUsd(plusPlans.monthly.priceUsd));
  await expect(row("Each call").getByRole("cell")).toHaveText([
    `Up to ${FREE_CALL_SECONDS / 60} minutes`,
    `Up to ${PLUS_CALL_SECONDS / 60} minutesStarting a call uses its full length`,
  ]);
  await expect(row("Your minutes")).toContainText(
    `${PLUS_SECONDS_PER_MONTH / 60} a month, up to ${PLUS_SECONDS_PER_DAY / 60} a day`,
  );
  await expect(row("Who you practise with").getByRole("cell")).toHaveText([
    "Pip",
    "Pip, Sterling, Bloop, and Miso",
  ]);
  const friends = page.getByRole("region", { name: "Who comes with Plus" });
  await expect(friends.getByRole("listitem")).toHaveCount(3);
  await expect(
    friends.getByRole("listitem").filter({ hasText: "Miso" }).getByText("Just arrived"),
  ).toBeVisible();
  await expect(friends.getByRole("link")).toHaveCount(0);

  const answer = page.getByText(/Cancel during the free days and you pay nothing\./);
  await expect(answer).toBeHidden();
  await page.getByRole("heading", { name: "What happens after the 7 free days?" }).click();
  await expect(answer).toBeVisible();
  expect(errors).toEqual([]);
});

test("the pricing page shows what changes for the learner, then leads back to the plans", async ({
  page,
}) => {
  await page.goto("/plus");
  await streamedIn(page);
  for (const benefit of [
    "Meet the hard question here first.",
    "Ship or sheep? Your ear decides.",
    "Know the one thing to work on next.",
  ])
    await expect(page.getByRole("region", { name: benefit }).getByText(/^Example: /)).toBeVisible();
  await page.getByRole("link", { name: "See the plans" }).click();
  await expect(page.getByRole("button", { name: "Start 7 days free" })).toBeInViewport();
});

test("the paywall answers what each door's visitor just wanted", async ({ page }) => {
  const doors = {
    "from=result": "Your full report is ready.",
    "from=cap": "Keep talking today.",
    "from=locked&friend=bloop": "Let Bloop out.",
    "from=locked&friend=miso": "Let Miso out.",
  };
  for (const [query, title] of Object.entries(doors)) {
    await page.goto(`/plus?${query}`);
    await streamedIn(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
});

test("with Plus, the pricing page still answers questions but never asks for money", async ({ page }) => {
  await plusPlan(page);
  await page.goto("/plus");
  await streamedIn(page);
  await expect(page.getByText("You have Plus.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sterling is out.");
  await expect(page.getByRole("link", { name: /Not now|See the plans/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Meet the hard question here first." })).toHaveCount(0);
  const friends = page.getByRole("region", { name: "Who comes with Plus" });
  await expect(friends.getByRole("link")).toHaveText(["Talk to Sterling", "Play with Bloop", "Talk to Miso"]);
  await expect(page.getByRole("table", { name: "Free and Plus, side by side" })).toBeVisible();
  await page.getByRole("heading", { name: "How do I cancel?" }).click();
  await expect(page.getByText(/press “Manage or cancel Plus”/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage or cancel Plus" })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /free|get plus|checkout/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /unlock|get plus/i })).toHaveCount(0);
});

test("coming back from Stripe without paying says nothing was charged", async ({ page }) => {
  await page.goto("/plus?cancelled=1");
  await expect(page.getByRole("status").filter({ hasText: "Checkout closed" })).toHaveText(
    "Checkout closed. Nothing was charged.",
  );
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
  await expect(page.getByRole("link", { name: "Read your full reports" })).toHaveAttribute(
    "href",
    "/practice",
  );
  expect(errors).toEqual([]);
});

test("the welcome screen greets the friend the visitor came for", async ({ page }) => {
  await plusPlan(page);
  await page.goto("/plus/welcome?friend=bloop");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bloop’s in.");
  await expect(page.getByRole("link", { name: "Play with Bloop" })).toHaveAttribute("href", "/talk/bloop");
  await page.goto("/plus/welcome?friend=miso");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Miso’s in.");
  await expect(page.getByRole("link", { name: "Talk to Miso" })).toHaveAttribute("href", "/talk/miso");
  // Pip is free, so there is nobody to unlock: Sterling, as without a friend.
  await page.goto("/plus/welcome?friend=pip");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sterling’s in.");
});

test("closing Stripe brings a visitor who came for Bloop back to Bloop", async ({ page }) => {
  await page.goto("/plus?cancelled=1&friend=bloop");
  await expect(page.getByRole("status").filter({ hasText: "Checkout closed" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Let Bloop out.");
});

test("the paywall from Bloop sells Bloop first, and lets his game be heard", async ({ page }) => {
  await page.route("**/audio/bloop/words/**", (route) =>
    route.fulfill({ status: 200, body: "", contentType: "audio/mp4" }),
  );
  await page.goto("/plus?from=locked&friend=bloop");
  await streamedIn(page);
  await expect(page.getByRole("heading", { name: "Ship or sheep? Your ear decides." })).toBeAttached();
  const titles = await page.getByRole("heading", { level: 2 }).allInnerTexts();
  const ear = titles.indexOf("Ship or sheep? Your ear decides.");
  expect(ear).toBeGreaterThanOrEqual(0);
  expect(ear).toBeLessThan(titles.indexOf("Meet the hard question here first."));
  const pair = page.getByRole("group", { name: "Hear “ship” and “sheep”" });
  await expect(pair.getByRole("button", { name: "ship", exact: true })).toBeVisible();

  // Without a friend in the address it stays Sterling's page, as before.
  await page.goto("/plus");
  await streamedIn(page);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(
    "Meet the hard question here first.",
  );
});

test("the paywall from Miso shows how a scene ends first, and keeps what goes wrong a surprise", async ({
  page,
}) => {
  await page.goto("/plus?from=locked&friend=miso");
  await streamedIn(page);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(
    "Rehearse the trip before you take it.",
  );
  const scene = page.getByRole("region", { name: "Rehearse the trip before you take it." });
  await expect(scene.getByText("You got your lunch.")).toBeVisible();
  await expect(page.getByText(/sold out/i)).toHaveCount(0);
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("the paywall's character scrolls away with the text instead of sliding over it", async ({ page }) => {
    await page.goto("/plus");
    const stage = page.locator("canvas[data-stage]");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    // While /plus streams in, its Suspense fallback and the page each draw a stage for a moment: measure the one left.
    await expect(stage).toHaveCount(1);
    const before = { stage: await stage.boundingBox(), heading: await heading.boundingBox() };

    await page.evaluate(() => scrollTo(0, 300));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(200);
    const after = { stage: await stage.boundingBox(), heading: await heading.boundingBox() };

    // Both moved up by the same distance: the character keeps its place above the heading.
    const moved = (before.heading?.y ?? 0) - (after.heading?.y ?? 0);
    expect(moved).toBeGreaterThan(200);
    expect((before.stage?.y ?? 0) - (after.stage?.y ?? 0)).toBeCloseTo(moved, 0);
  });

  test("the comparison fits without scrolling sideways", async ({ page }) => {
    await page.goto("/plus");
    await streamedIn(page);
    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    const fits = (element: Element) => element.scrollWidth <= element.clientWidth;
    expect(await page.locator("html").evaluate(fits)).toBe(true);
    // Its own box too: a word wider than its column would spill over the next one without widening the page.
    for (const cell of await table.locator("th, td").all()) expect(await cell.evaluate(fits)).toBe(true);
  });

  test("the landing's stage stays pinned behind its scrolling story", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("canvas[data-stage]")).toHaveCount(1);
    await page.evaluate(() => scrollTo(0, 600));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(400);
    expect((await page.locator("canvas[data-stage]").boundingBox())?.y).toBe(0);
  });
});
