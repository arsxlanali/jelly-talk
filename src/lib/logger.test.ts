import { describe, expect, it } from "vitest";
import { formatLine, redact } from "./logger";

describe("redact", () => {
  it("removes sensitive keys at any depth, case-insensitively", () => {
    expect(
      redact({
        userId: "u1",
        Email: "a@b.c",
        call: { transcript: ["hi"], seconds: 42 },
        items: [{ apiKey: "x" }],
      }),
    ).toEqual({
      userId: "u1",
      Email: "[redacted]",
      call: { transcript: "[redacted]", seconds: 42 },
      items: [{ apiKey: "[redacted]" }],
    });
  });

  it("serialises errors to name and message only", () => {
    expect(redact(new TypeError("boom"))).toEqual({ name: "TypeError", message: "boom" });
  });
});

describe("formatLine", () => {
  it("emits one JSON object with level and event", () => {
    const parsed = JSON.parse(formatLine("info", "call_ended", { seconds: 180 })) as Record<string, unknown>;
    expect(parsed).toMatchObject({ level: "info", event: "call_ended", seconds: 180 });
    expect(typeof parsed.time).toBe("string");
  });
});
