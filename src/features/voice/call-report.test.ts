import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));

import { CallReport } from "./call-report";

beforeEach(() => {
  track.mockClear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("CallReport", () => {
  it("counts the seconds from when the call went live, not from the button press", () => {
    const report = new CallReport("pip");
    vi.advanceTimersByTime(5_000);
    report.started(true);
    vi.advanceTimersByTime(42_400);
    report.ended("user");
    expect(track.mock.calls).toEqual([
      ["call_started", { character: "pip", is_anonymous: true }],
      ["call_ended", { character: "pip", seconds: 42, ended_by: "user" }],
    ]);
  });

  it("reports the first way a call ended and nothing after it", () => {
    const report = new CallReport("sterling");
    report.started(false);
    report.ended("cap");
    report.ended("user");
    expect(track).toHaveBeenCalledTimes(2);
    expect(track).toHaveBeenLastCalledWith("call_ended", expect.objectContaining({ ended_by: "cap" }));
  });

  it("reports nothing for a call that never went live", () => {
    new CallReport("pip").ended("error");
    expect(track).not.toHaveBeenCalled();
  });
});
