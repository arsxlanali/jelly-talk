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
  await page.route("**/api/practice", (route) =>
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
  await expect(page).toHaveURL(/\/practice$/);
  await page.reload();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await expect(page.getByLabel("Email address")).toHaveCount(0);
  expect(paidRequests).toBe(0);
  expect(errors).toEqual([]);
});

test("each call says its niche, and the filter narrows the list to one niche", async ({ page }, testInfo) => {
  await page.setViewportSize(
    testInfo.project.name === "mobile" ? { width: 375, height: 812 } : { width: 1280, height: 800 },
  );
  const asked: (string | null)[] = [];
  await page.route("**/api/practice*", (route) => {
    const character = new URL(route.request().url()).searchParams.get("character");
    asked.push(character);
    const all = [interview, entry];
    const entries =
      character === "pip" ? [] : all.filter((call) => !character || call.characterId === character);
    return route.fulfill({ json: { account: "saved", entries, next: null } });
  });
  await page.goto("/practice");
  const calls = page.getByRole("list", { name: "Previous calls" }).getByRole("listitem");
  await expect(calls).toHaveCount(2);
  await expect(calls.nth(0).getByRole("heading", { name: "Job interviews with Sterling" })).toBeVisible();
  await expect(calls.nth(0).getByText(/for Nurse/)).toBeVisible();
  await expect(calls.nth(1).getByRole("heading", { name: "Everyday conversation with Pip" })).toBeVisible();
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: `/tmp/pip-practice-niches-${testInfo.project.name}.png`, fullPage: true });

  await page.getByRole("button", { name: "Interviews" }).click();
  await expect(page.getByRole("button", { name: "Interviews" })).toHaveAttribute("aria-pressed", "true");
  await expect(calls).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Practise with Sterling" })).toHaveAttribute(
    "href",
    "/talk/sterling",
  );

  await page.getByRole("button", { name: "Everyday" }).click();
  await expect(page.getByRole("heading", { name: "No everyday chats yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to Pip" })).toHaveAttribute("href", "/talk/pip");

  await page.getByRole("button", { name: "Travel" }).click();
  await expect(page.getByRole("heading", { name: "No travel scenes yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Practise with Miso" })).toHaveAttribute("href", "/talk/miso");
  // In order, once each (dev mode's double effect may repeat the first read).
  expect([...new Set(asked)]).toEqual([null, "sterling", "pip", "miso"]);
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    testInfo.project.name === "mobile" ? 375 : 1280,
  );
});

test("guest history offers Google without hiding the reports", async ({ page }) => {
  await page.route("**/api/practice", (route) =>
    route.fulfill({ json: { account: "guest", entries: [entry], next: null } }),
  );
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Keep your practice with you" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
  await expect(page.getByText(/Until you connect an account/)).toBeVisible();
});

test("no session offers returning-account login and an honest empty state", async ({ page }) => {
  await page.route("**/api/practice", (route) =>
    route.fulfill({ json: { account: "none", entries: [], next: null } }),
  );
  await page.goto("/practice");
  await expect(page.getByRole("heading", { name: "Pick up where you left off" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your next conversation starts here" })).toBeVisible();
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
  await page.route("**/api/practice", (route) =>
    route.fulfill({ json: { account: "guest", entries: [entry], next: null } }),
  );
  await page.goto("/practice?auth=failed");
  await expect(page.getByRole("alert").filter({ hasText: "Google sign-in didn’t finish" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open report and practise" })).toBeVisible();
});

test("a Google account that already has practice can be opened, after saying what stays behind", async ({
  page,
}) => {
  await page.route("**/api/practice", (route) =>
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
