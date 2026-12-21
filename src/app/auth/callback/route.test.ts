import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  getAll: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
  finish: vi.fn(),
  create: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: () => Promise.resolve(mocks) }));
vi.mock("@/lib/env", () => ({
  authEnv: () => ({ APP_URL: "https://pip.example" }),
  supabaseEnv: () => ({
    NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test",
  }),
}));
vi.mock("@supabase/ssr", () => ({ createServerClient: mocks.create }));
vi.mock("@/server/services/account", () => ({ finishGoogle: mocks.finish }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.get.mockReturnValue({ value: "link" });
  mocks.getAll.mockReturnValue([{ name: "original", value: "guest" }]);
  mocks.create.mockImplementation(
    (
      _url: string,
      _key: string,
      options: { cookies: { setAll: (updates: { name: string; value: string; options: object }[]) => void } },
    ) => {
      options.cookies.setAll([{ name: "session", value: "replacement", options: {} }]);
      return {};
    },
  );
});
describe("Google callback", () => {
  it("commits cookies only after ownership verification and never redirects to a user-supplied next URL", async () => {
    mocks.finish.mockResolvedValue(true);
    const response = await GET(
      new Request(
        "https://untrusted.example/auth/callback?code=test&next=https://evil.example&sb_flow_id=flow",
      ),
    );
    expect(response.headers.get("location")).toBe("https://pip.example/practice");
    expect(mocks.set).toHaveBeenCalledWith("session", "replacement", {});
    expect(mocks.finish).toHaveBeenCalledWith({}, "test", "link", "flow");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("preserves the guest cookies if ownership or exchange fails", async () => {
    mocks.finish.mockResolvedValue(false);
    const response = await GET(new Request("https://pip.example/auth/callback?code=test"));
    expect(response.headers.get("location")).toBe("https://pip.example/practice?auth=failed");
    expect(mocks.set).not.toHaveBeenCalled();
  });
  it("requires a pending intent and does not exchange cancelled callbacks", async () => {
    await GET(new Request("https://pip.example/auth/callback?error=access_denied"));
    expect(mocks.finish).not.toHaveBeenCalled();
    mocks.get.mockReturnValue(undefined);
    await GET(new Request("https://pip.example/auth/callback?code=test"));
    expect(mocks.finish).not.toHaveBeenCalled();
  });
});
