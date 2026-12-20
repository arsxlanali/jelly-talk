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
  // The test jumps to the bottom of the story in a few hundred milliseconds, faster than any reader can scroll, so it
  // waits for the stage to mount (the story is hydrated) before tapping anything.
  await expect(page.locator("canvas[data-stage]")).not.toHaveAttribute("data-stage", "starting");

  // The roll call is a character select: it holds while the reader scrolls through the cast, and a tap picks.
  const rollCall = page.getByRole("list", { name: "The cast" });
  await rollCall.scrollIntoViewIfNeeded();
  await expect(rollCall.getByRole("listitem")).toHaveCount(4);
  await page.evaluate(() => {
    const chapter = document.getElementById("cast");
    if (chapter) window.scrollTo(0, chapter.offsetTop + (chapter.offsetHeight - innerHeight) * 0.95);
  });
  await expect(rollCall.locator('[aria-current="true"]')).toContainText("Miso");
  await rollCall.getByRole("button", { name: "Bloop" }).click();
  await expect(rollCall.locator('[aria-current="true"]')).toContainText("Bloop");
  await expect(page.getByText("Pronunciation · Plus.")).toBeVisible();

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
  await expect(page).toHaveURL(/\/talk$/);
  await expect(page.getByRole("button", { name: "Talk to Pip" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a press beside the landing's text reaches the jelly, not the page over it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas[data-stage]")).not.toHaveAttribute("data-stage", "starting");
  // Where Pip stands, clear of the heading and the card on both phone and desktop. If anything of the page's own
  // catches this point, Pip can't be poked or grabbed.
  const under = await page.evaluate(
    () => document.elementFromPoint(innerWidth * 0.7, innerHeight * 0.4)?.tagName,
  );
  expect(under).toBe("CANVAS");
});
