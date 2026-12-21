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
  await expect(page.getByText("Signed in as")).toBeVisible();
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

test("a guest sees sign in without blocking the first conversation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to Pip", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toHaveCount(0);
});

test("account checking has loading and retry states without showing a false signed-out state", async ({
  page,
}) => {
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
  await page.getByRole("button", { name: "Couldn’t check account. Try again" }).waitFor();
  fail = false;
  await page.getByRole("button", { name: "Couldn’t check account. Try again" }).click();
  await expect(page.getByLabel("Account for Sana")).toBeVisible();
});

test("shared page header uses the same account control and preserves state on failed logout", async ({
  page,
}) => {
  await page.route("**/api/account", (route) => route.fulfill({ json: signedIn }));
  await page.route("**/api/practice", (route) =>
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
