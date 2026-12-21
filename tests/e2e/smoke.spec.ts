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

  // The story: each Plus character gets its own chapter, honest about who takes calls, then the prices from the plans.
  const chapterOf = (name: string) => page.getByRole("region", { name: new RegExp(`^${name}:`) });
  await chapterOf("Sterling").scrollIntoViewIfNeeded();
  await expect(chapterOf("Sterling").getByText("With Plus")).toBeVisible();
  await expect(chapterOf("Sterling").getByRole("link", { name: "Unlock Sterling" })).toHaveAttribute(
    "href",
    "/plus?from=locked&friend=sterling",
  );
  await chapterOf("Bloop").scrollIntoViewIfNeeded();
  await expect(chapterOf("Bloop").getByRole("link", { name: "Unlock Bloop" })).toHaveAttribute(
    "href",
    "/plus?from=locked&friend=bloop",
  );
  await chapterOf("Miso").scrollIntoViewIfNeeded();
  await expect(chapterOf("Miso").getByText("Coming soon to Plus")).toBeVisible();
  await expect(chapterOf("Miso").getByRole("link")).toHaveCount(0);
  const prices = page.getByRole("region", { name: "Start with Pip. It’s free." });
  await prices.scrollIntoViewIfNeeded();
  await expect(prices.getByText("$59.99")).toBeVisible();
  await expect(prices.getByText("$12.99")).toBeVisible();
  await expect(prices.getByRole("link", { name: "Compare Free and Plus" })).toHaveAttribute("href", "/plus");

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

test("a member is offered everyone they can call, and never a price", async ({ page }) => {
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
  await page.goto("/");
  const hello = page.getByRole("region", { name: /Say it out loud/ });
  await expect(hello.getByRole("link", { name: "Talk to Sterling" })).toHaveAttribute(
    "href",
    "/talk/sterling",
  );
  await expect(hello.getByRole("link", { name: "Talk to Pip" })).toBeVisible();

  const last = page.getByRole("region", { name: "Who’s it going to be?" });
  await last.scrollIntoViewIfNeeded();
  await expect(last.getByRole("link", { name: "Talk to Sterling" })).toBeVisible();
  await expect(page.getByText(/\$\d/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Unlock/ })).toHaveCount(0);
});

test("every page says where the browser may talk to, and the journey breaks none of it", async ({ page }) => {
  // The browser reports each thing the policy blocks as a console error: "Refused to connect to …".
  const refused: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Content Security Policy"))
      refused.push(message.text());
  });
  const response = await page.goto("/");
  const policy = response?.headers()["content-security-policy"] ?? "";
  expect(policy).toContain("connect-src 'self'");
  expect(policy).toContain("wss://generativelanguage.googleapis.com");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["permissions-policy"]).toContain("microphone=(self)");
  for (const path of ["/talk/pip", "/plus", "/practice"]) await page.goto(path);
  expect(refused).toEqual([]);
});
