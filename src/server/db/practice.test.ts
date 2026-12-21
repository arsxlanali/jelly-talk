import { describe, expect, it, vi } from "vitest";
import { readPractice } from "./practice";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  in: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  or: vi.fn(),
}));
vi.mock("./client", () => ({ serviceClient: () => ({ from: mocks.from }) }));
describe("private history query", () => {
  it("always filters by server owner, bounds rows and sorts cursor ties by id", async () => {
    const result = Promise.resolve({ data: [], error: null });
    const query = { ...mocks, then: result.then.bind(result) };
    Object.values(mocks).forEach((fn) => fn.mockReturnValue(query));
    const cursor = { at: "2026-12-21T10:30:00.123456+00:00", id: "00000000-0000-4000-8000-000000000001" };
    expect(await readPractice("verified-owner", { cursor })).toEqual({ ok: true, rows: [] });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(mocks.order).toHaveBeenCalledWith("id", { ascending: false });
    expect(mocks.limit).toHaveBeenCalledWith(21);
    expect(mocks.or).toHaveBeenCalledWith(
      `started_at.lt.${cursor.at},and(started_at.eq.${cursor.at},id.lt.${cursor.id})`,
    );
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("role:interview->>role"));
    expect(mocks.eq).not.toHaveBeenCalledWith("character_id", expect.anything());
  });
  it("narrows to one character when the learner filters by niche", async () => {
    const result = Promise.resolve({ data: [], error: null });
    const query = { ...mocks, then: result.then.bind(result) };
    Object.values(mocks).forEach((fn) => fn.mockReturnValue(query));
    await readPractice("verified-owner", { character: "sterling" });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-owner");
    expect(mocks.eq).toHaveBeenCalledWith("character_id", "sterling");
  });
});
