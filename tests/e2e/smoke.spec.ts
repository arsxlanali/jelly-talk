import { expect, test } from "@playwright/test";

test("a stranger lands on Pip, scrolls past the Plus cast and the prices, and gets to the call in one tap", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Say it out loud. Pip’s listening.");

  // The story: each Plus character gets its own chapter, then the prices from the plans.
  for (const name of ["Sterling", "Bloop", "Miso"]) {
    const chapter = page.getByRole("region", { name: new RegExp(`^${name}:`) });
    await chapter.scrollIntoViewIfNeeded();
    await expect(chapter.getByText("With Plus")).toBeVisible();
  }
  const prices = page.getByRole("region", { name: "Start with Pip. It’s free." });
  await prices.scrollIntoViewIfNeeded();
  await expect(prices.getByText("$59.99")).toBeVisible();
  await expect(prices.getByText("$12.99")).toBeVisible();

  await prices.getByRole("link", { name: "Talk to Pip" }).click();
  await expect(page).toHaveURL(/\/talk\/pip$/);
  await expect(page.getByRole("button", { name: "Talk to Pip" })).toBeVisible();
  expect(errors).toEqual([]);
});
