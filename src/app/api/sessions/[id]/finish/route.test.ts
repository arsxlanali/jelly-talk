import { beforeEach, describe, expect, it, vi } from "vitest";

const finishCall = vi.hoisted(() => vi.fn());
vi.mock("@/server/services/call-feedback", () => ({ finishCall }));
vi.mock("@/server/services/entitlements", () => ({ planOf: () => Promise.resolve("free") }));
vi.mock("@/server/services/visitor", () => ({
  signedInVisitor: () => Promise.resolve({ ok: true, userId: "owner" }),
}));

import { MAX_TRANSCRIPT_CHARS, POST } from "./route";

const id = "0197b2c4-5d6e-7f80-9a1b-2c3d4e5f6a7b";
const post = (transcript: unknown) =>
  POST(
    new Request(`http://localhost/api/sessions/${id}/finish`, {
      method: "POST",
      body: JSON.stringify({ transcript }),
    }),
    { params: Promise.resolve({ id }) },
  );
const lines = (count: number, length: number) =>
  Array.from({ length: count }, () => ({ speaker: "user", text: "a".repeat(length) }));

beforeEach(() => finishCall.mockReset().mockResolvedValue({ ok: false, reason: "unavailable" }));

describe("POST finish", () => {
  it("refuses a transcript over the total cap before any model run, even when every line is short", async () => {
    const response = await post(lines(Math.ceil(MAX_TRANSCRIPT_CHARS / 1000) + 1, 1000));
    expect(response.status).toBe(400);
    expect(finishCall).not.toHaveBeenCalled();
  });

  it("passes a call-sized transcript on, and a refusal at the spend ceiling comes back as 503", async () => {
    const response = await post(lines(40, 200));
    expect(finishCall).toHaveBeenCalledOnce();
    expect(response.status).toBe(503);
  });
});
