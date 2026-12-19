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

  test.beforeEach(async ({ page }) => {
    await page.route("**/api/voice/session", (route) =>
      route.fulfill({
        json: {
          token: "test-token",
          model: "gemini-live-1",
          apiVersion: "v1beta",
          maxSeconds: 180,
          expiresAt: new Date(Date.now() + 240_000).toISOString(),
        },
      }),
    );
    // Stands in for Gemini Live: ready after setup, then Pip's opening reply in timed chunks, like the real stream.
    await page.routeWebSocket(/generativelanguage/, (socket) => {
      socket.onMessage((message) => {
        const text = typeof message === "string" ? message : message.toString();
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

  test("shows the call screen: live caption, time left, controls and the transcript, then the handoff", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/talk/pip");
    await page.getByRole("button", { name: "Talk to Pip" }).click();

    await expect(page.getByRole("button", { name: "End call" })).toBeVisible();
    await expect(page.getByText("Time left:")).toBeAttached();
    await expect(page.getByText("notepad", { exact: true })).toBeVisible();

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

    await page.keyboard.press("Escape");
    await expect(page.getByText("Pip is writing your 3 fixes…")).toBeVisible();
    await expect(page.getByRole("button", { name: "Talk again" })).toBeVisible();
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
  const box = await pip.boundingBox();
  if (!box) throw new Error("Pip has no box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 1.2, box.y + box.height * 0.3, { steps: 8 });
  await page.mouse.up();
  await pip.focus();
  await page.keyboard.press("Enter");

  expect(errors).toEqual([]);
});
