import { describe, expect, it, vi } from "vitest";
import { practiceHistory } from "./practice";

const feedback = {
  fixes: [{ said: "I go yesterday", better: "I went yesterday", why: "Past time." }],
  bestSentence: null,
  fillers: [],
  report: { fluency: "Private", grammar: "Private", vocabulary: "Private", nextTime: "Private" },
};
const row = {
  id: "00000000-0000-4000-8000-000000000001",
  character_id: "pip" as const,
  started_at: "2026-12-21T10:30:00.123456+00:00",
  feedback_status: "ready" as const,
  feedback,
  role: null,
};
describe("practice history", () => {
  it("returns summaries without transcript or premium report and scopes reads to the verified user", async () => {
    const read = vi.fn().mockResolvedValue({ ok: true, rows: [row] });
    const result = await practiceHistory("owner", "guest", undefined, { read });
    expect(read).toHaveBeenCalledWith("owner", {});
    expect(result).toEqual({
      ok: true,
      history: {
        account: "guest",
        entries: [
          {
            id: row.id,
            characterId: "pip",
            startedAt: row.started_at,
            status: "ready",
            fix: feedback.fixes[0],
            role: null,
          },
        ],
        next: null,
      },
    });
    expect(JSON.stringify(result)).not.toContain("Private");
  });
  it("labels interviews with their job, and passes the niche filter through", async () => {
    const interview = { ...row, character_id: "sterling" as const, role: "Nurse" };
    const read = vi.fn().mockResolvedValue({ ok: true, rows: [interview, { ...row, role: "Ignored" }] });
    const result = await practiceHistory("owner", "saved", { character: "sterling" }, { read });
    expect(read).toHaveBeenCalledWith("owner", { character: "sterling" });
    expect(result.ok && result.history.entries.map((entry) => entry.role)).toEqual(["Nurse", null]);
  });
  it("preserves timestamp precision and uses the last visible row as the cursor", async () => {
    const read = vi.fn().mockResolvedValue({ ok: true, rows: Array.from({ length: 21 }, () => row) });
    const result = await practiceHistory("owner", "saved", undefined, { read });
    expect(result.ok && result.history.entries).toHaveLength(20);
    expect(result.ok && result.history.next).toEqual({ at: row.started_at, id: row.id });
  });
  it("handles empty history and database failures without inventing reports", async () => {
    expect(
      await practiceHistory("owner", "guest", undefined, {
        read: vi.fn().mockResolvedValue({ ok: true, rows: [] }),
      }),
    ).toEqual({ ok: true, history: { account: "guest", entries: [], next: null } });
    expect(
      await practiceHistory("owner", "saved", undefined, { read: vi.fn().mockResolvedValue({ ok: false }) }),
    ).toEqual({ ok: false });
  });
});
