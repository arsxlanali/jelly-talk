import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), get_distinct_id: vi.fn() }));
vi.mock("posthog-js/dist/module.slim", () => ({ default: posthog }));

import { analyticsId, cleanProperties, startAnalytics, track } from "./analytics";

const callId = "8f1c2e9a-4b7d-4c1e-9a2b-3d4e5f6a7b8c";

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("without a PostHog key", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", ""));

  it("never starts PostHog, sends nothing and has no id to pass on", () => {
    startAnalytics();
    track("landing_viewed", {});
    expect(analyticsId()).toBeUndefined();
    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.get_distinct_id).not.toHaveBeenCalled();
  });
});

describe("with a PostHog key", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test"));

  it("sends the event with its properties", () => {
    track("call_ended", { character: "pip", seconds: 42, ended_by: "user" });
    expect(posthog.capture).toHaveBeenCalledWith("call_ended", {
      character: "pip",
      seconds: 42,
      ended_by: "user",
    });
  });

  it("captures nothing on its own: no clicks, pageviews, recordings or profiles", () => {
    startAnalytics();
    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        person_profiles: "never",
        before_send: cleanProperties,
      }),
    );
  });

  it("strips call ids and query strings from the page addresses PostHog adds", () => {
    const sent = cleanProperties({
      uuid: callId,
      event: "result_viewed",
      properties: {
        $current_url: `https://jelly.test/result/${callId}?with=pip`,
        $pathname: `/result/${callId}`,
        $referrer: "https://www.reddit.com/r/EnglishLearning",
        distinct_id: callId,
        seconds: 3,
      },
    });
    expect(sent?.properties).toEqual({
      $current_url: "https://jelly.test/result/[id]",
      $pathname: "/result/[id]",
      $referrer: "https://www.reddit.com/r/EnglishLearning",
      distinct_id: callId,
      seconds: 3,
    });
  });

  it("drops click ids, search words and free text that PostHog reads from the link", () => {
    const sent = cleanProperties({
      uuid: callId,
      event: "landing_viewed",
      properties: {
        token: "phc_test",
        $browser: "Chrome",
        utm_source: "tiktok",
        utm_campaign: "jane.doe@example.com",
        utm_content: "jane",
        fbclid: "CLICK123",
        ttclid: "CLICK456",
        ph_keyword: "a private search",
        $session_entry_fbclid: "CLICK123",
        $session_entry_url: "https://jelly.test/",
      },
    });
    expect(sent?.properties).toEqual({ token: "phc_test", $browser: "Chrome", utm_source: "tiktok" });
  });

  it("refuses unknown events and free text at compile time", () => {
    // @ts-expect-error a misspelt event
    track("call_begun", {});
    // @ts-expect-error a property that isn't on the list
    track("result_viewed", { character: "pip", status: "ready", best_sentence: "I went home" });
    // @ts-expect-error free text where a fixed word belongs
    track("paywall_viewed", { source: "I found it on Reddit" });
  });
});
