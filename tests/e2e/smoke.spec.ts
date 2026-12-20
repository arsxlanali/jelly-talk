import { expect, test } from "@playwright/test";

test("a stranger lands on Pip, sees the locked cast and gets to the call in one tap, without console errors", async ({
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
  await expect(page.getByRole("button", { name: "Poke Pip" })).toBeVisible();

  const cast = page.getByRole("list").filter({ hasText: "With Plus" });
  for (const name of ["Sterling", "Bloop", "Miso"]) {
    await expect(cast.getByRole("heading", { name })).toBeVisible();
  }
  await expect(cast.getByText("With Plus")).toHaveCount(3);

  await page.getByRole("link", { name: "Talk to Pip" }).click();
  await expect(page).toHaveURL(/\/talk\/pip$/);
  await expect(page.getByRole("button", { name: "Talk to Pip" })).toBeVisible();
  expect(errors).toEqual([]);
});
