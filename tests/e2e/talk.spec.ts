import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";
import { mockCall, sessionId, type CallRecord } from "./mock-call";

test("the talk page for Pip loads, and an unknown character shows the not-found page", async ({ page }) => {
  const response = await page.goto("/talk/pip");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Pip" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk to Pip" })).toBeVisible();

  // With Cache Components the prerendered shell starts the response as 200; notFound() then streams the 404 UI
  // and a noindex tag (node_modules/next/dist/docs/app/api-reference/file-conventions/loading.md, "Status codes").
  await page.goto("/talk/nobody");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  // React may hoist the streamed tag next to the shell's own, so there can be two identical ones: require at least one.
  await expect(page.locator('meta[name="robots"][content~="noindex"]').first()).toBeAttached();
});

test("the talk page is a character select: the arrows flip through the cast, and a Plus friend offers Plus", async ({
  page,
}) => {
  await page.goto("/talk");
  await expect(page.getByRole("heading", { name: "Pip" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk to Pip" })).toBeVisible();

  await page.getByRole("button", { name: "Next character" }).click();
  await expect(page.getByRole("heading", { name: "Sterling" })).toBeVisible();
  await expect(page).toHaveURL(/\/talk\/sterling$/);
  await expect(page.getByRole("button", { name: /^Talk to/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Unlock Sterling" })).toBeVisible();

  // The keyboard flips too, and wraps around: left from Pip is Miso.
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Miso" })).toBeVisible();

  // A shared link opens on that friend.
  await page.goto("/talk/miso");
  await expect(page.getByRole("heading", { name: "Miso" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Unlock Miso" })).toBeVisible();
  await page.goto("/talk/bloop");
  await expect(page.getByRole("link", { name: "Unlock Bloop" })).toBeVisible();
});

test("a blocked microphone explains what to do and never asks for a voice token", async ({ page }) => {
  // Simulate the user pressing "Block" on the browser's mic prompt.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  let tokenRequests = 0;
  await page.route("**/api/voice/session", (route) => {
    tokenRequests += 1;
    return route.abort();
  });

  await page.goto("/talk/pip");
  await page.getByRole("button", { name: "Talk to Pip" }).click();

  // Next adds its own empty role="alert" route announcer, so match ours by its text.
  await expect(page.getByRole("alert").filter({ hasText: "microphone is blocked" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled();
  expect(tokenRequests).toBe(0);
});

test.describe("with a working microphone", () => {
  // Chromium's fake device (playwright.config.ts): the mic, the audio worklet and the token request really run.
  test.use({ permissions: ["microphone"] });

  test("a deployment with voice switched off says so instead of a generic error", async ({ page }) => {
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({ status: 503, json: { error: "voice_disabled" } }),
    );

    await page.goto("/talk/pip");
    await page.getByRole("button", { name: "Talk to Pip" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "aren't switched on" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("Pip's topic chips: my day by default, work small talk on request, interviews sent to Sterling", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(
      testInfo.project.name === "mobile" ? { width: 375, height: 812 } : { width: 1280, height: 800 },
    );
    const asked: unknown[] = [];
    await page.route("**/api/voice/session", (route) => {
      asked.push(route.request().postDataJSON());
      return route.fulfill({ status: 429, json: { error: "cap_reached" } });
    });
    await page.goto("/talk/pip");
    const topics = page.getByRole("group", { name: "What to talk about" });
    await expect(topics.getByRole("button", { name: "My day" })).toHaveAttribute("aria-pressed", "true");
    await expect(topics.getByRole("link", { name: "Job interview" })).toHaveAttribute(
      "href",
      "/talk/sterling",
    );
    await page.screenshot({ path: `/tmp/pip-topics-${testInfo.project.name}.png` });
    await topics.getByRole("button", { name: "Work small talk" }).click();
    await expect(topics.getByRole("button", { name: "Work small talk" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(topics.getByRole("button", { name: "My day" })).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Talk to Pip" }).click();
    await expect.poll(() => asked).toEqual([{ character: "pip", topic: "work" }]);
    await expect(page.locator("body")).toHaveJSProperty(
      "scrollWidth",
      testInfo.project.name === "mobile" ? 375 : 1280,
    );
  });

  test("today's free call used: no retry that would fail again, but the way to Plus", async ({ page }) => {
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({ status: 429, json: { error: "cap_reached" } }),
    );

    await page.goto("/talk/pip");
    await page.getByRole("button", { name: "Talk to Pip" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "today's free call used" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See Plus" })).toHaveAttribute("href", "/plus?from=cap");
  });

  test("plus, this month's pool used: says when it comes back, never sells Plus again", async ({ page }) => {
    await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({ status: 429, json: { error: "month_cap_reached" } }),
    );

    await page.goto("/talk/pip");
    await page.getByRole("button", { name: "Talk to Pip" }).click();

    const alert = page.getByRole("alert").filter({ hasText: "this month’s 120 minutes used" });
    await expect(alert).toContainText(/They come back on 1 \w+\./);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See Plus" })).toHaveCount(0);
    // Nobody can be called until then, but Bloop's rounds need no call.
    await expect(page.getByRole("link", { name: "Train your ear with Bloop" })).toHaveAttribute(
      "href",
      "/talk/bloop",
    );
  });
});

test.describe("minutes already used up, in Karachi", () => {
  // Days are UTC, so there the minutes come back at five in the morning.
  test.use({ permissions: ["microphone"], timezoneId: "Asia/Karachi" });
  const usedUp = (page: Page) =>
    page.route("**/api/voice/minutes", (route) =>
      route.fulfill({ json: { minutes: { cap: "cap_reached", seconds: 0, of: "day" } } }),
    );

  test("free: says so before anyone taps, with the time the call comes back", async ({ page }) => {
    await usedUp(page);
    await page.goto("/talk/pip");
    const alert = page.getByRole("alert").filter({ hasText: "today's free call used" });
    await expect(alert).toContainText("Pip is back at 05:00, or keep talking now with Plus.");
    await expect(page.getByRole("button", { name: "Talk to Pip" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "See Plus" })).toHaveAttribute("href", "/plus?from=cap");
  });

  test("plus: Sterling asks nothing first, Bloop still plays, and the call returns with the minutes", async ({
    page,
  }) => {
    await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
    await usedUp(page);
    await page.goto("/talk/sterling");
    const alert = page.getByRole("alert").filter({ hasText: "today’s 15 minutes used" });
    await expect(alert).toContainText("They come back at 05:00.");
    await expect(page.getByRole("button", { name: "Start interview" })).toHaveCount(0);

    // The tab was left open past the reset: coming back to it is enough.
    const five = { cap: null, seconds: 300, of: "day" };
    await page.route("**/api/voice/minutes", (route) => route.fulfill({ json: { minutes: five } }));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByRole("button", { name: "Start interview" })).toBeVisible();
    await expect(alert).toHaveCount(0);
    // Less than an interview takes: said before it starts, not by the clock running out.
    await expect(page.getByText("Only 5 minutes left today, so this call will be short.")).toBeVisible();

    await usedUp(page);
    await page.reload();
    await page.getByRole("link", { name: "Train your ear with Bloop" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bloop");
    await expect(alert).toHaveCount(0);
  });
});

test.describe("a call, with the voice service mocked", () => {
  test.use({ permissions: ["microphone"] });
  const result = {
    status: "ready",
    characterId: "pip",
    feedback: {
      fixes: [{ said: "I go to the market", better: "I went to the market", why: "It already happened." }],
      bestSentence: null,
      spokenRange: { low: "B1", high: "A2", evidence: "I go to the market with my sister" },
      fillers: [{ word: "um", count: 2 }],
      report: null,
    },
  };
  let call: CallRecord;

  test.beforeEach(async ({ page }) => {
    call = await mockCall(page, {
      opening: ["Well, hello! I'm Pip, ", "and my notepad is ", "officially OPEN."],
      result,
    });
  });

  test("shows the call screen: live caption, whose turn, time left, controls and the transcript, then the result screen", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/talk/pip");
    await page.getByRole("button", { name: "Talk to Pip" }).click();

    await expect(page.getByRole("button", { name: "End call" })).toBeVisible();
    await expect(page.getByText("Time left:")).toBeAttached();
    await expect(page.getByText("notepad", { exact: true })).toBeVisible();
    // Whose turn it is replaces any guessing: Pip opens the call, so it is Pip's turn first.
    await expect(page.getByRole("status").filter({ hasText: /Pip is (thinking|talking)/ })).toBeVisible();

    await page.keyboard.press("t");
    const transcript = page.getByRole("complementary", { name: "Transcript" });
    await expect(transcript).toBeVisible();
    await expect(
      transcript.getByText("Well, hello! I'm Pip, and my notepad is officially OPEN."),
    ).toBeVisible();

    await page.keyboard.press("m");
    await expect(page.getByRole("button", { name: "Mute microphone" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // A poke in a call goes to the model, which answers in its own voice; a second one straight after is held back.
    const pip = page.getByRole("button", { name: "Poke Pip" });
    await pip.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect.poll(() => call.sent.filter((text) => text.includes("poked you")).length).toBe(1);
    await expect(page.locator(".pop-in")).toHaveCount(0);

    // Hanging up sends the transcript and opens the result: the fix, the fillers, and the locked report.
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`/result/${sessionId}\\?with=pip$`));
    expect(JSON.stringify(call.finished)).toContain("officially OPEN.");
    expect(call.grantRequest).toEqual({ character: "pip", topic: "day" });
    await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Your fixes" }).getByText("I went to the market"),
    ).toBeVisible();
    await expect(page.getByText("You said “um” twice.")).toBeVisible();
    // The range is free, in order, and shows the line it rests on only when asked.
    const range = page.getByRole("region", { name: "Your speaking range" });
    await expect(range.getByText("Likely A2–B1")).toBeVisible();
    await expect(range.getByText(/with my sister/)).toBeHidden();
    await range.getByText("What this means").click();
    await expect(range.getByText("“I go to the market with my sister”")).toBeVisible();
    await expect(page.getByRole("link", { name: "Unlock the full report" })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("the speaking range on a saved result", () => {
  const feedback = {
    fixes: [{ said: "I go to the market", better: "I went to the market", why: "It already happened." }],
    bestSentence: null,
    fillers: [],
    report: null,
  };
  const open = async (page: Page, extra: object) => {
    await page.route(`**/api/sessions/${sessionId}`, (route) =>
      route.fulfill({ json: { status: "ready", characterId: "pip", feedback: { ...feedback, ...extra } } }),
    );
    await page.goto(`/result/${sessionId}?with=pip`);
    await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
  };

  test("says so when the call was too short to judge, instead of guessing", async ({ page }) => {
    await open(page, { spokenRange: null });
    await expect(
      page
        .getByRole("region", { name: "Your speaking range" })
        .getByText(/Not enough speaking to estimate yet/),
    ).toBeVisible();
  });

  test("shows nothing for a call saved before the range existed", async ({ page }) => {
    await open(page, {});
    await expect(page.getByRole("region", { name: "Your speaking range" })).toHaveCount(0);
  });
});

test("a call with nothing to fix says so, and leads with the best line instead of a made-up correction", async ({
  page,
}) => {
  const feedback = {
    fixes: [],
    bestSentence: "I'd have been less nervous if I'd rehearsed it.",
    spokenRange: { low: "C1", high: "C2", evidence: "I'd have been less nervous if I'd rehearsed it." },
    fillers: [],
    report: null,
  };
  await page.route(`**/api/sessions/${sessionId}`, (route) =>
    route.fulfill({ json: { status: "ready", characterId: "pip", feedback } }),
  );
  await page.goto(`/result/${sessionId}?with=pip`);
  await expect(page.getByRole("heading", { name: "Nothing to fix this time" })).toBeVisible();
  await expect(page.getByText("Nothing you said to Pip needed correcting.", { exact: false })).toBeVisible();
  await expect(page.getByRole("list", { name: "Your fixes" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Now from memory" })).toHaveCount(0);
  await expect(page.getByText("Your best line")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Your speaking range" }).getByText("Likely C1–C2"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Unlock the full report" })).toBeVisible();
});

test("Pip can be poked, dragged and pressed with the keyboard without any console errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/talk/pip");
  const pip = page.getByRole("button", { name: "Poke Pip" });
  await expect(pip).toBeVisible();
  await pip.click();
  // Pip answers out loud and in a bubble; the bubble is also the live region screen readers hear.
  await expect(page.getByText(/tickles|Boop/)).toBeVisible();
  const box = await pip.boundingBox();
  if (!box) throw new Error("Pip has no box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 1.2, box.y + box.height * 0.3, { steps: 8 });
  // Hold the stretch like a person does: the pull is a spring, and a drag over in a few milliseconds barely moves
  // it. (It only passed before because software GL froze the page and the next frame took one huge step.)
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(page.getByText(/taffy|Wheee|My bit/)).toBeVisible();
  await page.getByRole("button", { name: "Pip's voice when you poke" }).click();
  await expect(page.getByRole("button", { name: "Pip's voice when you poke" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await pip.focus();
  await page.keyboard.press("Enter");

  expect(errors).toEqual([]);
});

test("a member plays a whole ear round with Bloop: sixteen words, an answer each time, then the score", async ({
  page,
}) => {
  // Sixteen words at the round's real pace: each waits for its cue and for Bloop to finish talking, and a right answer
  // holds for a moment before the next. That is ~25-35 s by design, over the default 30 s limit.
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
  // The real clips, not a stand-in: a stand-in once hid that none of them had been committed.
  const missing: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/audio/bloop/words/") && !response.ok()) missing.push(response.url());
  });

  await page.goto("/talk/bloop");
  await page.getByRole("button", { name: "Start listening" }).click();
  const words = page.getByRole("group", { name: "Which word did you hear?" });
  const progress = page.getByRole("progressbar", { name: "Round" });
  for (let go = 1; go <= 16; go++) {
    await expect(progress).toHaveAttribute("aria-valuenow", String(go));
    await words.getByRole("button").first().click();
    // A right answer moves on by itself after a moment; a wrong one waits for the learner to go on.
    const next = page.getByRole("button", { name: go < 16 ? "Next word" : "See how you did" });
    const movedOn =
      go < 16
        ? progress.and(page.locator(`[aria-valuenow="${go + 1}"]`))
        : page.getByRole("heading", { name: /^Your ear/ });
    await expect(next.or(movedOn)).toBeVisible();
    if (await next.isVisible()) await next.click();
  }

  await expect(page.getByRole("heading", { name: /^Your ear: \d+ of 16$/ })).toBeVisible();
  await page.getByRole("button", { name: "Try another pair" }).click();
  await expect(page.getByRole("button", { name: "Start listening" })).toBeVisible();
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test("the ear round answers back: a miss goes red and marks the bar, three right in a row earn a streak", async ({
  page,
}) => {
  await page.route("**/api/plan", (route) => route.fulfill({ json: { plan: "plus" } }));
  // Which word is playing: the clip's address names it (preloading fetches the next one but never plays it).
  await page.addInitScript(() => {
    window.Audio = class extends window.Audio {
      override play() {
        const page = document.documentElement.dataset;
        page.lastClip = this.src;
        page.word = "playing";
        for (const over of ["pause", "ended"]) this.addEventListener(over, () => (page.word = "over"));
        return super.play();
      }
    };
  });
  const playing = async () => {
    // The word plays after a short pause; the buttons wake up once it has.
    await expect(words.getByRole("button").first()).toBeEnabled();
    const src = (await page.locator("html").getAttribute("data-last-clip")) ?? "";
    return decodeURIComponent(src.split("/").pop() ?? "").replace(/\.m4a$/, "");
  };
  const progress = page.getByRole("progressbar", { name: "Round" });
  const words = page.getByRole("group", { name: "Which word did you hear?" });

  await page.goto("/talk/bloop");
  await page.getByRole("button", { name: "Start listening" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "1");
  // Bloop settles before the first word: nothing to answer or replay yet.
  await expect(page.getByText("Get ready…")).toBeVisible();
  await expect(words.getByRole("button").first()).toBeDisabled();

  const first = await playing();
  await expect(page.getByRole("button", { name: "Slower" })).toBeEnabled();
  await words
    .getByRole("button")
    .filter({ hasNotText: new RegExp(`^${first}$`) })
    .click();
  await expect(words.locator('[data-answer="wrong"]')).toHaveCount(1);
  // Bloop talks now, so the word he is talking about must not still be playing under him.
  await expect(page.locator("html")).toHaveAttribute("data-word", "over", { timeout: 200 });
  await expect(words.getByRole("button", { name: `Hear “${first}”` })).toHaveAttribute(
    "data-answer",
    "right",
  );
  await expect(progress.locator(".progress-step").first()).toHaveAttribute("data-mark", "wrong");
  await page.getByRole("button", { name: "Next word" }).click();

  for (let go = 2; go <= 4; go++) {
    await expect(progress).toHaveAttribute("aria-valuenow", String(go));
    await words.getByRole("button", { name: await playing(), exact: true }).click();
    if (go === 4) await expect(page.getByText("3 in a row")).toBeVisible();
  }
  await expect(progress.locator(".progress-step").nth(1)).toHaveAttribute("data-mark", "right");
});
