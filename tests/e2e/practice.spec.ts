import { expect, test } from "./fixtures";

const id = "00000000-0000-4000-8000-000000000001";
const fix = { said: "I go yesterday", better: "I went yesterday", why: "It happened in the past." };
const entry = {
  id,
  characterId: "pip",
  startedAt: "2026-12-21T10:30:00.123456+00:00",
  status: "ready",
  fix,
  role: null,
};
const interview = {
  ...entry,
  id: "00000000-0000-4000-8000-000000000003",
  characterId: "sterling",
  role: "Nurse",
  fix: { said: "I am working here since 2020", better: "I have worked here since 2020", why: "Still true." },
};
const result = {
  status: "ready",
  characterId: "pip",
  feedback: { fixes: [fix], bestSentence: null, fillers: [], report: null },
};

test("reopens a previous report and practises a correction without another voice or AI request", async ({
  page,
}, testInfo) => {
  await page.setViewportSize(
    testInfo.project.name === "mobile" ? { width: 375, height: 812 } : { width: 1280, height: 800 },
  );
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let paidRequests = 0;
  await page.route("**/api/voice/session", (route) => {
    paidRequests += 1;
    return route.abort();
  });
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "saved", entries: [entry], next: null } }),
  );
  await page.route(`**/api/sessions/${id}`, (route) => route.fulfill({ json: result }));
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Previous calls" })).toBeVisible();
  await page.screenshot({ path: `/tmp/pip-practice-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("link", { name: "Open report and practise" }).click();
  await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
  // The practice card asks from memory: the better way is hidden until asked for, then hidden again.
  const exercise = page.getByRole("region", { name: "Now from memory" });
  await page.screenshot({ path: `/tmp/pip-result-${testInfo.project.name}.png`, fullPage: true });
  await expect(exercise.getByText(fix.said, { exact: true })).toBeVisible();
  await expect(exercise.getByText(fix.better, { exact: true })).toBeHidden();
  await exercise.getByRole("button", { name: "Show the better way" }).click();
  await expect(exercise.getByText(fix.better, { exact: true })).toBeVisible();
  await exercise.getByRole("button", { name: "Start again" }).click();
  await expect(exercise.getByText(fix.better, { exact: true })).toBeHidden();
  await page.getByRole("link", { name: "Save and revisit your practice" }).click();
  await expect(page).toHaveURL(/\/practice\?with=pip$/);
  await page.reload();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await expect(page.getByLabel("Email address")).toHaveCount(0);
  expect(paidRequests).toBe(0);
  expect(errors).toEqual([]);
});

test("each friend has a tab: Pip's opens first, the arrows move along, Plus friends say what Plus gives", async ({
  page,
}, testInfo) => {
  await page.setViewportSize(
    testInfo.project.name === "mobile" ? { width: 375, height: 812 } : { width: 1280, height: 800 },
  );
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "free" } }));
  await page.route("**/api/practice*", (route) => {
    const character = new URL(route.request().url()).searchParams.get("character");
    const entries = [interview, entry].filter((call) => call.characterId === character);
    return route.fulfill({ json: { account: "saved", entries, next: null } });
  });
  await page.goto("/practice");
  const tabs = page.getByRole("tablist", { name: "Reports by friend" });
  await expect(tabs.getByRole("tab")).toHaveText(["Pip", "Sterling", "Bloop", "Miso"]);
  await expect(tabs.getByRole("tab", { name: "Pip" })).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: "Everyday conversation" })).toBeVisible();
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  await expect(panel.getByRole("link", { name: "Talk to Pip" })).toHaveAttribute("href", "/talk/pip");
  await page.screenshot({ path: `/tmp/pip-practice-tabs-${testInfo.project.name}.png`, fullPage: true });

  // The tabs pattern: arrows move and open, the address keeps the tab, the page wears the friend's world.
  await tabs.getByRole("tab", { name: "Pip" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Sterling" })).toBeFocused();
  await expect(tabs.getByRole("tab", { name: "Sterling" })).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(/\/practice\?with=sterling$/);
  await expect(page.locator("[data-world]").first()).toHaveAttribute("data-world", "sterling");
  await expect(panel.getByRole("heading", { name: "Job interviews" })).toBeVisible();
  await expect(panel.getByText("For Nurse")).toBeVisible();
  // On the free plan, Sterling's tab still shows past interviews and leads to Plus.
  await expect(panel.getByRole("link", { name: "Unlock Sterling" })).toHaveAttribute(
    "href",
    "/plus?from=locked&friend=sterling",
  );

  await page.keyboard.press("ArrowRight");
  await expect(panel.getByRole("heading", { name: "Pronunciation" })).toBeVisible();
  await expect(panel.getByText(/aren’t saved here/)).toBeVisible();
  await page.keyboard.press("End");
  await expect(panel.getByRole("heading", { name: "No travel scenes yet" })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Unlock Miso" })).toHaveAttribute(
    "href",
    "/plus?from=locked&friend=miso",
  );
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Pip" })).toHaveAttribute("aria-selected", "true");

  // A link back to a tab opens it.
  await page.goto("/practice?with=sterling");
  await expect(tabs.getByRole("tab", { name: "Sterling" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    testInfo.project.name === "mobile" ? 375 : 1280,
  );
});

test("guest history offers Google without hiding the reports", async ({ page }) => {
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "guest", entries: [entry], next: null } }),
  );
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Keep your practice with you" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
  await expect(page.getByText(/Until you connect an account/)).toBeVisible();
});

test("no session offers returning-account login and an honest empty state", async ({ page }) => {
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "none", entries: [], next: null } }),
  );
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Pick up where you left off" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No everyday chats yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to Pip" })).toHaveAttribute("href", "/talk/pip");
});

test("history has loading, recoverable failure and pagination without duplicate summaries", async ({
  page,
}) => {
  let fail = true;
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/practice*", async (route) => {
    await pending;
    if (fail) return route.fulfill({ status: 503, json: { error: "unavailable" } });
    const older = new URL(route.request().url()).searchParams.has("at");
    return route.fulfill({
      json: {
        account: "saved",
        entries: older ? [{ ...entry, id: "00000000-0000-4000-8000-000000000002" }] : [entry],
        next: older ? null : { at: entry.startedAt, id },
      },
    });
  });
  await page.goto("/practice");
  await expect(page.getByRole("status").filter({ hasText: "Opening your practice…" })).toBeVisible();
  release?.();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t open your practice" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toHaveCount(1);
  await page.getByRole("button", { name: "Show earlier calls" }).click();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Show earlier calls" })).toHaveCount(0);
});

test("cancelled Google sign-in preserves guest practice and explains the next step", async ({ page }) => {
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "guest", entries: [entry], next: null } }),
  );
  await page.goto("/practice?auth=failed");
  await expect(page.getByRole("alert").filter({ hasText: "Google sign-in didn’t finish" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
});

test("a Google account that already has practice can be opened, after saying what stays behind", async ({
  page,
}) => {
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "guest", entries: [entry], next: null } }),
  );
  await page.goto("/practice?auth=existing");
  const card = page.getByRole("region", { name: "You already have an account" });
  await expect(card.getByText(/calls you made here as a guest won’t move with you/)).toBeVisible();
  await expect(card.getByRole("button", { name: "Open my account" })).toBeEnabled();
  // One card about accounts with one button: Google's own picker offers the other accounts.
  await expect(card.getByRole("button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();

  // A guest who paid would lose Plus by leaving, so they are never offered it.
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
  await page.reload();
  await expect(card.getByText(/your Plus belongs to the practice in this browser/)).toBeVisible();
  await expect(card.getByRole("button")).toHaveText(["Continue with Google"]);
});
