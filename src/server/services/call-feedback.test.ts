import { describe, expect, it, vi } from "vitest";
import type { ModelFeedback, SceneFeedback } from "@/features/feedback/schema";
import type { Claim, FeedbackOutcome, SessionRow } from "@/server/db/sessions";
import { finishCall, getCallResult, MIN_LEARNER_WORDS } from "./call-feedback";
import type { ModelRun } from "./feedback-model";

const user = (text: string) => ({ speaker: "user" as const, text });
const enoughWords = user(
  "Yesterday I go to the market with my sister and we buyed many vegetables for the dinner, um, it was very fun",
);
const tooFew = user("Hello, I am fine thanks.");

const modelFeedback: ModelFeedback = {
  fixes: [{ said: "I go to the market", better: "I went to the market", why: "It happened yesterday." }],
  bestSentence: "It was very fun",
  spokenRange: { low: "A2", high: "B1", evidence: "I go to the market with my sister" },
  report: {
    fluency: "Good pace.",
    grammar: "Watch past tenses.",
    vocabulary: "Nice range.",
    nextTime: "Past tense.",
  },
};

const sceneFeedback: SceneFeedback = {
  ...modelFeedback,
  scene: {
    outcome: "got_it",
    evidence: "Can I move my booking to tonight?",
    surprise: "handled",
    counterLine: { heard: "Your booking starts tomorrow.", said: "Oh no", better: "Could you check again?" },
    tryNext: "Ask what they can do before you accept the first option.",
  },
};

function deps(
  claim: Claim,
  run: ModelRun = {
    ok: true,
    data: modelFeedback,
    costUsd: 0.002,
    tokens: { input: 900, output: 400 },
    ms: 1800,
  },
) {
  let row: SessionRow = {
    character_id: "pip",
    feedback_status: "writing",
    feedback_attempts: 1,
    feedback: null,
    scene: claim.ok ? (claim.scene ?? null) : null,
  };
  return {
    underCeiling: vi.fn(() => Promise.resolve(true)),
    claim: vi.fn(() => Promise.resolve(claim)),
    write: vi.fn(() => Promise.resolve(run)),
    writeScene: vi.fn(() =>
      Promise.resolve({
        ok: true as const,
        data: sceneFeedback,
        costUsd: 0.003,
        tokens: { input: 1200, output: 500 },
        ms: 2100,
      }),
    ),
    addSpend: vi.fn(() => Promise.resolve(true)),
    save: vi.fn((_id: string, outcome: FeedbackOutcome) => {
      row = {
        ...row,
        feedback_status: outcome.status,
        feedback: outcome.status === "ready" ? outcome.feedback : null,
      };
      return Promise.resolve(true);
    }),
    read: vi.fn(() => Promise.resolve({ ok: true as const, row })),
  };
}

const finish = {
  sessionId: "s-1",
  userId: "u-1",
  requestId: "r-1",
  transcript: [enoughWords],
  fullReport: false,
};

describe("finishCall", () => {
  it("pays for no model run once today's spend is at the ceiling, and keeps the attempt for later", async () => {
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "pip",
      interview: undefined,
      scene: undefined,
    });
    d.underCeiling.mockResolvedValue(false);
    expect(await finishCall(finish, d)).toEqual({ ok: false, reason: "unavailable" });
    expect(d.claim).not.toHaveBeenCalled();
    expect(d.write).not.toHaveBeenCalled();
  });

  it("writes feedback once, adds the counted fillers, and adds the model's cost to today's spend", async () => {
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "pip",
      interview: undefined,
      scene: undefined,
    });
    const result = await finishCall(finish, d);
    expect(d.write).toHaveBeenCalledOnce();
    expect(d.addSpend).toHaveBeenCalledWith(0.002);
    expect(result).toEqual({
      ok: true,
      result: {
        status: "ready",
        characterId: "pip",
        // The full report stays on the server for a free visitor; the speaking range is theirs.
        feedback: { ...modelFeedback, fillers: [{ word: "um", count: 1 }], report: null },
      },
    });
  });

  it("returns the full report to Plus", async () => {
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "pip",
      interview: undefined,
      scene: undefined,
    });
    const result = await finishCall({ ...finish, fullReport: true }, d);
    expect(result).toMatchObject({ ok: true, result: { feedback: { report: modelFeedback.report } } });
  });

  it("saves an answer with nothing to fix as ready, not as a failure to retry", async () => {
    const clean = { ...modelFeedback, fixes: [] };
    const d = deps(
      { ok: true, transcript: [enoughWords], characterId: "pip", interview: undefined, scene: undefined },
      { ok: true, data: clean, costUsd: 0.002, tokens: { input: 900, output: 200 }, ms: 1500 },
    );
    const result = await finishCall(finish, d);
    expect(result).toMatchObject({ ok: true, result: { status: "ready", feedback: { fixes: [] } } });
  });

  it(`skips the model when the learner said under ${MIN_LEARNER_WORDS} words`, async () => {
    const d = deps({
      ok: true,
      transcript: [tooFew],
      characterId: "pip",
      interview: undefined,
      scene: undefined,
    });
    const result = await finishCall({ ...finish, transcript: [tooFew] }, d);
    expect(d.write).not.toHaveBeenCalled();
    expect(d.addSpend).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: true, result: { status: "too_short", characterId: "pip" } });
  });

  it("gives the feedback from the stored transcript, not the one sent now (a retry can't swap the words)", async () => {
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "pip",
      interview: undefined,
      scene: undefined,
    });
    await finishCall(
      { ...finish, transcript: [user("something else entirely, said only on the retry request")] },
      d,
    );
    expect(d.write).toHaveBeenCalledWith([enoughWords], "Pip", undefined);
  });

  it("reviews a Sterling call as the interview stored when it started, for the role the learner picked", async () => {
    const interview = { role: "Nurse", level: "first_job" } as const;
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "sterling",
      interview,
      scene: undefined,
    });
    await finishCall(finish, d);
    expect(d.write).toHaveBeenCalledWith([enoughWords], "Sterling", interview);
  });

  it("judges a Miso call against the scene stored when it started, and keeps how the scene ended", async () => {
    const d = deps({
      ok: true,
      transcript: [enoughWords],
      characterId: "miso",
      interview: undefined,
      scene: "hotel",
    });
    const result = await finishCall(finish, d);
    expect(d.writeScene).toHaveBeenCalledWith([enoughWords], "hotel");
    expect(d.write).not.toHaveBeenCalled();
    expect(d.addSpend).toHaveBeenCalledWith(0.003);
    expect(result).toMatchObject({
      ok: true,
      // Which scene it was comes too: the result's title depends on it.
      result: { status: "ready", scene: "hotel", feedback: { scene: sceneFeedback.scene } },
    });
  });

  it("doesn't run the model for a call it can't claim (someone else's, already written, or out of attempts)", async () => {
    const d = deps({ ok: false, reason: "not_claimable" });
    await finishCall(finish, d);
    expect(d.write).not.toHaveBeenCalled();
  });

  it("records a failed run, still charges what it cost, and offers a retry", async () => {
    const d = deps(
      { ok: true, transcript: [enoughWords], characterId: "pip", interview: undefined, scene: undefined },
      { ok: false, cause: "feedback did not match the schema", costUsd: 0.001, ms: 2000 },
    );
    const result = await finishCall(finish, d);
    expect(d.addSpend).toHaveBeenCalledWith(0.001);
    expect(d.save).toHaveBeenCalledWith("s-1", { status: "failed", costUsd: 0.001 });
    expect(result).toEqual({ ok: true, result: { status: "failed", characterId: "pip", canRetry: true } });
  });
});

describe("getCallResult", () => {
  it("says not found for a call that isn't the visitor's", async () => {
    const read = vi.fn(() => Promise.resolve({ ok: true as const, row: undefined }));
    const d = { ...deps({ ok: false, reason: "not_claimable" }), read };
    expect(await getCallResult("s-1", "someone-else", false, d)).toEqual({ ok: false, reason: "not_found" });
  });
});
