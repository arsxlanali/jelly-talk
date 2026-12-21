import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
const mocks = vi.hoisted(() => ({ getUser: vi.fn(), history: vi.fn() }));
vi.mock("@/server/services/visitor", () => ({
  sessionClient: () => Promise.resolve({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/server/services/practice", () => ({ practiceHistory: mocks.history }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "verified-owner", is_anonymous: true } },
    error: null,
  });
  mocks.history.mockResolvedValue({ ok: true, history: { account: "guest", entries: [], next: null } });
});
describe("GET private practice", () => {
  it("uses the verified identity, never a user id supplied in the URL", async () => {
    const response = await GET(new Request("http://localhost/api/practice?user_id=someone-else"));
    expect(response.status).toBe(200);
    expect(mocks.history).toHaveBeenCalledWith("verified-owner", "guest", {
      cursor: undefined,
      character: undefined,
    });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });
  it("returns an empty sign-in state without creating a guest or reading anyone's records", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
    const response = await GET(new Request("http://localhost/api/practice"));
    expect(await response.json()).toEqual({ account: "none", entries: [], next: null });
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it("rejects malformed cursors before querying the database", async () => {
    const response = await GET(new Request("http://localhost/api/practice?at=bad&id=bad"));
    expect(response.status).toBe(400);
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it("filters by a callable character and rejects any other value before querying", async () => {
    await GET(new Request("http://localhost/api/practice?character=sterling"));
    expect(mocks.history).toHaveBeenCalledWith("verified-owner", "guest", {
      cursor: undefined,
      character: "sterling",
    });
    mocks.history.mockClear();
    for (const character of ["bloop", "", "sterling' or 1=1"]) {
      const url = `http://localhost/api/practice?character=${encodeURIComponent(character)}`;
      expect((await GET(new Request(url))).status).toBe(400);
    }
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it("shows an outage rather than inventing an empty account", async () => {
    mocks.history.mockResolvedValue({ ok: false });
    expect((await GET(new Request("http://localhost/api/practice"))).status).toBe(503);
  });
});
