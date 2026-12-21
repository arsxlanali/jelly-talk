import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ visitor: vi.fn(), remembered: vi.fn() }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/server/services/visitor", () => ({ signedInVisitor: mocks.visitor }));
vi.mock("@/server/services/call-memory", () => ({ rememberedFix: mocks.remembered }));

const fix = { said: "I go to market yesterday", better: "I went to the market yesterday" };
const get = (query: string) => GET(new Request(`http://localhost/api/voice/memory${query}`));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.visitor.mockResolvedValue({ ok: true, userId: "verified-owner" });
  mocks.remembered.mockResolvedValue(fix);
});

describe("GET call memory", () => {
  it("reads the verified visitor's own memory, never a user named in the URL", async () => {
    const response = await get("?with=pip&user_id=someone-else");
    expect(await response.json()).toEqual({ fix });
    expect(mocks.remembered).toHaveBeenCalledWith("verified-owner", "pip");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });

  it("rejects anything but a callable character before reading", async () => {
    for (const query of ["", "?with=bloop", "?with=pip%27%20or%201%3D1"]) {
      expect((await get(query)).status).toBe(400);
    }
    expect(mocks.remembered).not.toHaveBeenCalled();
  });

  it("answers nothing remembered for a first-time visitor, without creating one", async () => {
    mocks.visitor.mockResolvedValue({ ok: false, cause: "no session" });
    expect(await (await get("?with=pip")).json()).toEqual({ fix: null });
    expect(mocks.remembered).not.toHaveBeenCalled();
  });

  it("answers nothing remembered when the lookup fails, so the call screen never breaks", async () => {
    mocks.remembered.mockRejectedValue(new Error("down"));
    const response = await get("?with=pip");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ fix: null });
  });
});
