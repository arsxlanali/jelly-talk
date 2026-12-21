import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendCheckoutCompleted } from "./product-analytics";

const analyticsId = "0197b2c4-5d6e-7f80-9a1b-2c3d4e5f6a7b";
const checkout = { plan: "yearly", trial: true, analyticsId } as const;
const env = (key?: string) => () => ({
  NEXT_PUBLIC_POSTHOG_KEY: key,
  NEXT_PUBLIC_POSTHOG_HOST: "https://ph.test",
});

/** A stand-in for fetch that keeps what was sent. */
function capture(answer: () => Promise<Response> = () => Promise.resolve(new Response())) {
  const sent: { url: string; body: unknown; signal: unknown }[] = [];
  const fetch = async (url: string, init: RequestInit) => {
    sent.push({ url, body: await new Request(url, init).json(), signal: init.signal });
    return answer();
  };
  return { sent, fetch };
}

describe("sendCheckoutCompleted", () => {
  const warn = vi.spyOn(console, "warn");
  beforeEach(() => warn.mockReset().mockImplementation(() => undefined));
  afterEach(() => warn.mockReset());

  it("sends one anonymous event under the browser's id, with a time limit", async () => {
    const { sent, fetch } = capture();
    await sendCheckoutCompleted(checkout, { env: env("phc_test"), fetch });
    expect(sent).toEqual([
      {
        url: "https://ph.test/i/v0/e/",
        body: {
          api_key: "phc_test",
          event: "checkout_completed",
          distinct_id: analyticsId,
          properties: { plan: "yearly", trial: true, $process_person_profile: false },
        },
        signal: expect.any(AbortSignal) as unknown,
      },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("makes up a random id when the browser sent none", async () => {
    const { sent, fetch } = capture();
    await sendCheckoutCompleted({ ...checkout, analyticsId: undefined }, { env: env("phc_test"), fetch });
    expect(sent[0]?.body).toMatchObject({ distinct_id: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown });
  });

  it("sends nothing without a key", async () => {
    const { sent, fetch } = capture();
    await sendCheckoutCompleted(checkout, { env: env(), fetch });
    await sendCheckoutCompleted(checkout, { env: env(""), fetch });
    expect(sent).toEqual([]);
  });

  it.each([
    ["times out", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    ["answers 500", () => Promise.resolve(new Response(null, { status: 500 }))],
  ])("tries once and logs one line, without the id, when PostHog %s", async (_, answer) => {
    const { sent, fetch } = capture(answer);
    await expect(sendCheckoutCompleted(checkout, { env: env("phc_test"), fetch })).resolves.toBeUndefined();
    expect(sent).toHaveLength(1);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).not.toContain(analyticsId);
  });
});
