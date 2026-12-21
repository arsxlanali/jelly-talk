import { expect, test } from "./fixtures";
const signedIn = { status: "signed_in", name: "Sana" };

test("signed-in home shows account identity, private practice and working logout", async ({
  page,
}, testInfo) => {
  await page.setViewportSize(
    testInfo.project.name === "mobile" ? { width: 375, height: 812 } : { width: 1280, height: 800 },
  );
  let saved = true;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.route("**/api/account", (route) =>
    route.fulfill({ json: saved ? signedIn : { status: "guest" } }),
  );
  await page.route("**/api/account/signout", (route) => {
    saved = false;
    return route.fulfill({ json: { status: "signed_out" } });
  });
  await page.goto("/");
  const account = page.getByText("S", { exact: true });
  await expect(page.getByRole("link", { name: "Your practice", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toHaveCount(0);
  await page.getByLabel("Account for Sana").click();
  await expect(page.getByText("Signed in with Google")).toBeVisible();
  const panel = page.locator("details[open]");
  await expect(panel.getByText("Free", { exact: true })).toBeVisible();
  await expect(panel.getByRole("link", { name: "Get Plus" })).toHaveAttribute("href", "/plus");
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    testInfo.project.name === "mobile" ? 375 : 1280,
  );
  await page.screenshot({ path: `/tmp/pip-account-${testInfo.project.name}.png` });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeHidden();
  await page.getByLabel("Account for Sana").click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(account).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the header shows the learner's Google photo, and their initial when the photo won't load", async ({
  page,
}) => {
  const photo = "https://lh3.googleusercontent.com/a/test-photo=s96-c";
  await page.route("**/api/account", (route) => route.fulfill({ json: { ...signedIn, avatarUrl: photo } }));
  await page.route("**/_next/image*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }),
  );
  await page.goto("/");
  const summary = page.getByLabel("Account for Sana");
  await expect(summary.locator("img")).toHaveAttribute(
    "src",
    /_next\/image\?url=https%3A%2F%2Flh3\.googleusercontent\.com/,
  );
  await expect(summary.getByTestId("avatar-initial")).toHaveCount(0);

  await page.unroute("**/_next/image*");
  await page.route("**/_next/image*", (route) => route.fulfill({ status: 404, body: "" }));
  await page.reload();
  await expect(summary.getByTestId("avatar-initial")).toHaveText("S");
  await expect(summary.locator("img")).toHaveCount(0);
});

test("a guest sees sign in without blocking the first conversation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to Pip", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toHaveCount(0);
});

test("one failed read of the account is asked again quietly, with no error shown", async ({ page }) => {
  let reads = 0;
  await page.route("**/api/account", (route) => {
    reads += 1;
    return route.fulfill(reads === 1 ? { status: 503, json: { error: "unavailable" } } : { json: signedIn });
  });
  // Notes on the page itself if the error ever shows, however briefly.
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.getElementById("account-unavailable")) document.documentElement.dataset.sawError = "yes";
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect(page.getByLabel("Account for Sana")).toBeVisible();
  expect(reads).toBe(2);
  await expect(page.locator("html")).not.toHaveAttribute("data-saw-error");
});

test("account checking has loading and retry states without showing a false signed-out state", async ({
  page,
}, testInfo) => {
  let release: (() => void) | undefined;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let fail = true;
  await page.route("**/api/account", async (route) => {
    await wait;
    return route.fulfill(fail ? { status: 503, json: { error: "unavailable" } } : { json: signedIn });
  });
  await page.goto("/");
  await expect(page.getByRole("status", { name: "Checking account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toHaveCount(0);
  release?.();
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toHaveAccessibleDescription("Account didn’t load.");
  // On a phone the button is a round icon; wider, it says what it does.
  const box = await retry.boundingBox();
  if (testInfo.project.name === "mobile") expect(box).toMatchObject({ width: 44, height: 44 });
  else await expect(page.getByText("Account didn’t load.")).toBeInViewport();
  fail = false;
  await retry.click();
  await expect(page.getByLabel("Account for Sana")).toBeVisible();
});

test("shared page header uses the same account control and preserves state on failed logout", async ({
  page,
}) => {
  await page.route("**/api/account", (route) => route.fulfill({ json: signedIn }));
  await page.route("**/api/practice*", (route) =>
    route.fulfill({ json: { account: "saved", entries: [], next: null } }),
  );
  await page.route("**/api/account/signout", (route) =>
    route.fulfill({ status: 503, json: { error: "unavailable" } }),
  );
  await page.goto("/");
  await page.getByRole("link", { name: "Your practice", exact: true }).first().click();
  await expect(page).toHaveURL(/\/practice$/);
  await page.getByRole("navigation", { name: "Page" }).getByLabel("Account for Sana").click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t sign out" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Page" }).getByLabel("Account for Sana")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toHaveCount(0);
});
