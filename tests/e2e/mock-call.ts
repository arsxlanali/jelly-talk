import type { Page } from "@playwright/test";

/** One second of a quiet 220 Hz tone as 24 kHz PCM16, base64: enough for the player, captions and mouth to run. */
function toneChunk(): string {
  const samples = new Int16Array(24000);
  for (let i = 0; i < samples.length; i++)
    samples[i] = Math.round(Math.sin((i / 24000) * 2 * Math.PI * 220) * 4000);
  return Buffer.from(samples.buffer).toString("base64");
}

export const sessionId = "8f1c2e9a-4b7d-4c1e-9a2b-3d4e5f6a7b8c";

/** What the page sent during one mocked call, filled in as it happens. */
export type CallRecord = { sent: string[]; grantRequest: unknown; finished: unknown };

/**
 * Stands in for our voice and session routes and for Gemini Live: a token, then the character's opening line in
 * timed chunks like the real stream, then `result` from the finish and result routes.
 */
export async function mockCall(
  page: Page,
  { opening, result, maxSeconds = 180 }: { opening: readonly string[]; result: object; maxSeconds?: number },
): Promise<CallRecord> {
  const record: CallRecord = { sent: [], grantRequest: undefined, finished: undefined };
  await page.route(`**/api/sessions/${sessionId}/finish`, (route) => {
    record.finished = route.request().postDataJSON();
    return route.fulfill({ json: result });
  });
  await page.route(`**/api/sessions/${sessionId}`, (route) => route.fulfill({ json: result }));
  await page.route("**/api/voice/session", (route) => {
    record.grantRequest = route.request().postDataJSON();
    return route.fulfill({
      json: {
        token: "test-token",
        model: "gemini-live-1",
        apiVersion: "v1beta",
        maxSeconds,
        expiresAt: new Date(Date.now() + (maxSeconds + 60) * 1000).toISOString(),
        sessionId,
      },
    });
  });
  await page.routeWebSocket(/generativelanguage/, (socket) => {
    socket.onMessage((message) => {
      const text = typeof message === "string" ? message : message.toString();
      record.sent.push(text);
      if (text.includes('"setup"')) socket.send(JSON.stringify({ setupComplete: {} }));
      if (!text.includes('"clientContent"')) return;
      opening.forEach((chunk, index) =>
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
      setTimeout(
        () => socket.send(JSON.stringify({ serverContent: { turnComplete: true } })),
        opening.length * 300 + 300,
      );
    });
  });
  return record;
}
