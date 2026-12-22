import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetSavedInterview,
  readSavedInterview,
  saveInterview,
  subscribeSavedInterview,
} from "./saved-interview";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  vi.stubGlobal("window", new EventTarget());
});

describe("the saved interview", () => {
  it("is gone after sign-out, and the cards that show it hear about it", () => {
    saveInterview({ role: "Nurse", level: "mid", jobAd: "Night shifts on a surgical ward." });
    const onChange = vi.fn();
    subscribeSavedInterview(onChange);
    forgetSavedInterview();
    expect(readSavedInterview()).toBeNull();
    expect(onChange).toHaveBeenCalledOnce();
  });
});
