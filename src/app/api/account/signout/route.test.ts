import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
const signOut = vi.hoisted(() => vi.fn());
vi.mock("@/server/services/account", () => ({ signOutCurrentAccount: signOut }));
beforeEach(() => vi.resetAllMocks());
const request = (origin?: string) =>
  new Request("https://pip.example/api/account/signout", {
    method: "POST",
    headers: origin ? { origin } : {},
  });
describe("same-origin sign out", () => {
  it("rejects missing or cross-site origins before touching auth", async () => {
    expect((await POST(request())).status).toBe(403);
    expect((await POST(request("https://other.example"))).status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
  });
  it("returns success only when the local session has been revoked", async () => {
    signOut.mockResolvedValue(true);
    const response = await POST(request("https://pip.example"));
    expect(await response.json()).toEqual({ status: "signed_out" });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(signOut).toHaveBeenCalledOnce();
  });
  it("keeps failures visible rather than reporting a successful sign-out", async () => {
    signOut.mockResolvedValue(false);
    expect((await POST(request("https://pip.example"))).status).toBe(503);
  });
});
