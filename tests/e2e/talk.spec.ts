import { expect, test } from "@playwright/test";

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
  await page.goto("/talk/bloop");
  await expect(page.getByRole("heading", { name: "Bloop" })).toBeVisible();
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
});

/** One second of a quiet 220 Hz tone as 24 kHz PCM16, base64: enough for the player, captions and mouth to run. */
function toneChunk(): string {
  const samples = new Int16Array(24000);
  for (let i = 0; i < samples.length; i++)
    samples[i] = Math.round(Math.sin((i / 24000) * 2 * Math.PI * 220) * 4000);
  return Buffer.from(samples.buffer).toString("base64");
}

test.describe("a call, with the voice service mocked", () => {
  test.use({ permissions: ["microphone"] });
  /** What the page sent to the mocked Gemini Live socket in this test. */
  let sent: string[] = [];
  /** What the page sent to the finish route when the call ended. */
  let finished: unknown;
  const sessionId = "8f1c2e9a-4b7d-4c1e-9a2b-3d4e5f6a7b8c";
  const result = {
    status: "ready",
    characterId: "pip",
    feedback: {
      fixes: [{ said: "I go to the market", better: "I went to the market", why: "It already happened." }],
      bestSentence: null,
      fillers: [{ word: "um", count: 2 }],
      report: null,
    },
  };

  test.beforeEach(async ({ page }) => {
    sent = [];
    finished = undefined;
    await page.route(`**/api/sessions/${sessionId}/finish`, (route) => {
      finished = route.request().postDataJSON();
      return route.fulfill({ json: result });
    });
    await page.route(`**/api/sessions/${sessionId}`, (route) => route.fulfill({ json: result }));
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({
        json: {
          token: "test-token",
          model: "gemini-live-1",
          apiVersion: "v1beta",
          maxSeconds: 180,
          expiresAt: new Date(Date.now() + 240_000).toISOString(),
          sessionId,
        },
      }),
    );
    // Stands in for Gemini Live: ready after setup, then Pip's opening reply in timed chunks, like the real stream.
    await page.routeWebSocket(/generativelanguage/, (socket) => {
      socket.onMessage((message) => {
        const text = typeof message === "string" ? message : message.toString();
        sent.push(text);
        if (text.includes('"setup"')) socket.send(JSON.stringify({ setupComplete: {} }));
        if (!text.includes('"clientContent"')) return;
        const chunks = ["Well, hello! I'm Pip, ", "and my notepad is ", "officially OPEN."];
        chunks.forEach((chunk, index) =>
          setTimeout(() => {
            socket.send(
              JSON.stringify({
                serverContent: {
                  modelTurn: {
                    parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: toneChunk() } }],
                  },
                  outputTranscription: { text: chunk },
                },
              }),
            );
          }, index * 300),
        );
        setTimeout(() => socket.send(JSON.stringify({ serverContent: { turnComplete: true } })), 1200);
      });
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
    await expect.poll(() => sent.filter((text) => text.includes("poked you")).length).toBe(1);
    await expect(page.locator(".pop-in")).toHaveCount(0);

    // Hanging up sends the transcript and opens the result: the fix, the fillers, and the locked report.
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`/result/${sessionId}$`));
    expect(JSON.stringify(finished)).toContain("officially OPEN.");
    await expect(page.getByRole("heading", { name: "1 thing to say better" })).toBeVisible();
    await expect(page.getByText("I went to the market")).toBeVisible();
    await expect(page.getByText("You said “um” twice.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Unlock the full report" })).toBeVisible();
    expect(errors).toEqual([]);
  });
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
