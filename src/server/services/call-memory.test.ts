import { describe, expect, it, vi } from "vitest";
import { rememberedFix } from "./call-memory";

vi.mock("@/server/db/sessions", () => ({ readLastFix: vi.fn() }));

const fix = { said: "I go to market yesterday", better: "I went to the market yesterday" };

describe("rememberedFix", () => {
  it("returns Pip's last fix for this learner, or null when there is none", async () => {
    const lastFix = vi.fn().mockResolvedValueOnce(fix).mockResolvedValueOnce(undefined);
    expect(await rememberedFix("user-1", "pip", { lastFix })).toEqual(fix);
    expect(lastFix).toHaveBeenCalledWith("user-1", "pip");
    expect(await rememberedFix("user-1", "pip", { lastFix })).toBeNull();
  });

  it("never reads memory for Sterling: his notes come with the interview", async () => {
    const lastFix = vi.fn();
    expect(await rememberedFix("user-1", "sterling", { lastFix })).toBeNull();
    expect(lastFix).not.toHaveBeenCalled();
  });
});
