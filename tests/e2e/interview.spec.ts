import { expect, test } from "./fixtures";
import { mockCall, sessionId } from "./mock-call";

const jobAd = "St Mary's is hiring a night nurse for its surgical ward. You'll lead clear handovers.";
const report = {
  fluency: "You kept going without long pauses.",
  grammar: "Past tenses were mostly right.",
  vocabulary: "Clear, plain workplace words.",
  nextTime: "Open with one sentence on who you are and what you do best.",
};
const result = {
  status: "ready",
  characterId: "sterling",
  feedback: {
    fixes: [
      {
        said: "I am working there since 2021",
        better: "I’ve worked there since 2021",
        why: "It started in the past and is still true.",
      },
    ],
    bestSentence: "I led the night shift for two years.",
    fillers: [],
    report,
  },
};

test("a free visitor who picks Sterling is offered Plus, never a call", async ({ page }) => {
  let asked = false;
  await page.route("**/api/voice/session", (route) => {
    asked = true;
    return route.abort();
  });
  await page.goto("/talk/sterling");
  await expect(page.getByRole("link", { name: "Unlock Sterling" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start interview" })).toHaveCount(0);
  expect(asked).toBe(false);
});

test.describe("Sterling on Plus, with the voice service mocked", () => {
  test.use({ permissions: ["microphone"] });

  test("set up the job, take the interview with its progress, then the review in Sterling's world", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
    const call = await mockCall(page, {
      opening: ["Good afternoon. I'm Sterling. ", "Question one. ", "Tell me about yourself."],
      result,
      maxSeconds: 600,
    });

    await page.goto("/talk/sterling");
    // Start interview opens the setup on the stage: Sterling steps aside and the questions come in, one at a time.
    await page.getByRole("button", { name: "Start interview" }).click();
    const setup = page.locator("section[aria-labelledby=setup-step-title]");
    await expect(page.getByRole("button", { name: "Previous character" })).toHaveCount(0);
    await expect(setup.getByRole("heading", { name: "Which job is the interview for?" })).toBeVisible();
    await expect(page.getByText("Answer as you would on the day.")).toBeVisible();
    await setup.getByRole("button", { name: /^Something else/ }).click();
    await expect(setup.getByRole("button", { name: "Next" })).toBeDisabled();
    await setup.getByRole("button", { name: "Back" }).click();
    await setup.getByRole("button", { name: "Nurse" }).click();
    await expect(setup.getByRole("heading", { name: "How senior is the job?" })).toBeVisible();
    await setup.getByRole("button", { name: /^First job/ }).click();
    // Optional third step: the job ad. Empty, the button says so; pasted, Sterling gets a brief of it.
    await expect(setup.getByRole("heading", { name: "Got the job ad?" })).toBeVisible();
    await expect(setup.getByRole("button", { name: "Start without it" })).toBeVisible();
    await setup.getByLabel("The job ad").fill(jobAd);
    await setup.getByRole("button", { name: "Start interview" }).click();
    await expect(setup).toBeHidden();

    await expect(page.getByRole("button", { name: "End call" })).toBeVisible();
    await expect
      .poll(() => call.grantRequest)
      .toEqual({
        character: "sterling",
        interview: { role: "Nurse", level: "first_job", jobAd },
      });
    await expect(page.getByText("Question 1 of 5")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`/result/${sessionId}\\?with=sterling$`));
    await expect(page.locator("[data-world=sterling]").first()).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Your fixes" }).getByText("I’ve worked there since 2021"),
    ).toBeVisible();
    await expect(page.getByText(report.nextTime)).toBeVisible();
    await expect(page.getByRole("link", { name: "Unlock the full report" })).toHaveCount(0);
    expect(errors).toEqual([]);

    // The setup is remembered: practising for the same job again is one tap, and "Change" reopens the setup.
    await page.goto("/talk/sterling");
    await expect(page.getByText("Rehearsing for Nurse, first job, with the job ad.")).toBeVisible();
    await page.getByRole("button", { name: "Change" }).click();
    await expect(page.getByRole("heading", { name: "Which job is the interview for?" })).toBeVisible();
    // Closing goes back to the select.
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: "Previous character" })).toBeVisible();
  });
});
