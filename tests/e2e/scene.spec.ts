import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { mockCall, sessionId } from "./mock-call";

const evidence = "Can I move my booking to tonight?";
const better = "Could you check if there’s a room free tonight?";

/** A finished hotel scene, as our server returns it to a Plus member. */
const endedAs = (outcome: "got_it" | "partly" | "not_yet") => ({
  status: "ready",
  characterId: "miso",
  scene: "hotel",
  feedback: {
    fixes: [{ said: "I have booking", better: "I have a booking", why: "One booking needs “a”." }],
    bestSentence: evidence,
    fillers: [],
    report: {
      fluency: "You kept going at the desk.",
      grammar: "Watch “a” and “the”.",
      vocabulary: "Clear travel words.",
      nextTime: "Ask what they can do.",
    },
    scene: {
      outcome,
      evidence: outcome === "not_yet" ? null : evidence,
      surprise: { got_it: "handled", partly: "helped", not_yet: "missed" }[outcome],
      counterLine: { heard: "I can see you, Rivera, but…", said: "Oh no. What I do?", better },
      tryNext: "Ask what they can do before you accept the first offer.",
    },
  },
});

const asMember = (page: Page) =>
  page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));

const openCard = async (page: Page, scene: "Café" | "Hotel") => {
  await page.goto("/talk/miso");
  await page.getByRole("button", { name: "Pick a scene" }).click();
  await expect(page.getByRole("heading", { name: "Where are we going?" })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^${scene}`) }).click();
};

test.describe("Miso on Plus, with the voice service mocked", () => {
  test.use({ permissions: ["microphone"] });

  test("pick a scene, read its card, play it with the goal in view, then see how it ended", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await asMember(page);
    const call = await mockCall(page, {
      opening: ["Okay, you've just walked into ", "a small hotel. ", "Good evening!"],
      result: endedAs("got_it"),
      maxSeconds: 300,
    });

    // The wrong scene first: Back returns to the choice.
    await openCard(page, "Café");
    await expect(page.getByRole("heading", { name: "Order a lunch with no meat" })).toBeVisible();
    await expect(page.getByText("I’m your server.")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByText("I’ll play whoever works there.")).toBeVisible();
    await page.getByRole("button", { name: /^Hotel/ }).click();
    await expect(page.getByText("I’m on the desk tonight.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Get your room key tonight" })).toBeVisible();
    await expect(page.getByText("Rivera")).toBeVisible();
    await expect(page.getByText("“Could you check again?”")).toBeVisible();
    await expect(page.getByText("Uses 5 minutes")).toBeVisible();
    await page.getByRole("button", { name: "Start the scene" }).click();

    await expect(page.getByRole("button", { name: "End call" })).toBeVisible();
    // Only the scene's id is sent: nothing the learner could type reaches Miso's instructions.
    await expect.poll(() => call.grantRequest).toEqual({ character: "miso", scene: "hotel" });
    // The card has left with the setup: this is the goal under the clock.
    await expect(page.getByText("Get your room key tonight")).toBeVisible();
    await expect(page.getByText("Name: Rivera")).toBeVisible();

    await page.getByRole("button", { name: "End call" }).click();
    await expect(page).toHaveURL(new RegExp(`/result/${sessionId}\\?with=miso$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You got the room.");
    const scene = page.getByRole("region", { name: "How it went" });
    await expect(scene.getByText(evidence)).toBeVisible();
    await expect(scene.getByText(better)).toBeVisible();
    await expect(scene.getByText(/you dealt with it yourself/)).toBeVisible();
    // The usual fixes follow, and the next step is another scene.
    await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Play another scene" })).toHaveAttribute(
      "href",
      "/talk/miso",
    );
    expect(errors).toEqual([]);
  });

  test("a full month says when the minutes come back, and offers no scene to start", async ({ page }) => {
    await asMember(page);
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({ status: 429, json: { error: "month_cap_reached" } }),
    );
    await openCard(page, "Hotel");
    await page.getByRole("button", { name: "Start the scene" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "this month’s" })).toBeVisible();
    await expect(page.getByRole("button", { name: /scene|Try again/ })).toHaveCount(0);
  });
});

test("with the day's minutes used, Miso says so before offering a scene; if that can't be checked, he still plays", async ({
  page,
}) => {
  await asMember(page);
  const answer = (cap: "cap_reached" | null, seconds: number) =>
    page.route("**/api/voice/minutes", (route) =>
      route.fulfill({ json: { minutes: { cap, seconds, of: "day" } } }),
    );
  await answer(null, 600);
  await page.goto("/talk/miso");
  await expect(page.getByText("10 of today’s 15 minutes left. A scene uses 5.")).toBeVisible();

  await answer("cap_reached", 0);
  await page.goto("/talk/miso");
  await expect(page.getByRole("alert").filter({ hasText: "today’s 15 minutes used" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pick a scene" })).toHaveCount(0);

  // The call itself still checks the minutes, so an unknown answer must not lock anyone out.
  await page.route("**/api/voice/minutes", (route) => route.fulfill({ status: 500, body: "down" }));
  await page.reload();
  await expect(page.getByRole("button", { name: "Pick a scene" })).toBeVisible();
});

test("a scene that nearly worked, or didn't, says so and still shows the line that works", async ({
  page,
}) => {
  for (const [outcome, title, surprise] of [
    ["partly", "Nearly.", /Miso helped you through it/],
    ["not_yet", "Not this time.", /still open when the scene ended/],
  ] as const) {
    await page.route(`**/api/sessions/${sessionId}`, (route) => route.fulfill({ json: endedAs(outcome) }));
    await page.goto(`/result/${sessionId}?with=miso`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText(surprise)).toBeVisible();
    await expect(page.getByText(better)).toBeVisible();
  }
});

test("a scene with nothing to fix still opens with how it ended, and never counts zero fixes", async ({
  page,
}) => {
  const ended = endedAs("got_it");
  await page.route(`**/api/sessions/${sessionId}`, (route) =>
    route.fulfill({ json: { ...ended, feedback: { ...ended.feedback, fixes: [] } } }),
  );
  await page.goto(`/result/${sessionId}?with=miso`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You got the room.");
  await expect(page.getByRole("heading", { name: "Nothing to fix this time" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Your fixes" })).toHaveCount(0);
});

test("a scene with too little said gets advice about scenes, not about your day", async ({ page }) => {
  await page.route(`**/api/sessions/${sessionId}`, (route) =>
    route.fulfill({ json: { status: "too_short", characterId: "miso" } }),
  );
  await page.goto(`/result/${sessionId}?with=miso`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Miso needs a bit more to go on");
  await expect(page.getByText(/say what you came for/)).toBeVisible();
});

test("a blocked microphone says what to do, and trying again keeps the scene", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await asMember(page);
  await openCard(page, "Hotel");
  await page.getByRole("button", { name: "Start the scene" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Your microphone is blocked." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
