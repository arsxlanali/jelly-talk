import { cast } from "@/features/characters/cast";
import { expect, test } from "./fixtures";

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

  // The roll call is a character select: it holds while the reader scrolls through the cast, and the arrows pick.
  // The picked friend's name sits under its podium; it pitches itself in a bubble on stage.
  const rollCall = page.locator("#cast");
  await rollCall.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const chapter = document.getElementById("cast");
    if (chapter) window.scrollTo(0, chapter.offsetTop + (chapter.offsetHeight - innerHeight) * 0.95);
  });
  await expect(rollCall.getByText("Miso", { exact: true })).toBeVisible();
  await rollCall.getByRole("button", { name: "Previous character" }).click();
  await expect(rollCall.getByText("Bloop", { exact: true })).toBeVisible();
  await expect(rollCall.getByText("Pronunciation")).toBeVisible();
  await expect(page.locator("[aria-live=polite]").getByText(cast.bloop.pitch)).toBeVisible();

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
