import { beforeEach, describe, expect, it, vi } from "vitest";
import { finishGoogle, isSavedAccount, startGoogle, switchToExisting } from "./account";
import { sessionClient } from "./visitor";
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  linkIdentity: vi.fn(),
  signInWithOAuth: vi.fn(),
  exchangeCodeForSession: vi.fn(),
}));
vi.mock("@/server/db/subscriptions", () => ({ readSubscription: vi.fn() }));
vi.mock("./visitor", () => ({ sessionClient: () => Promise.resolve({ auth: mocks }) }));
const guest = { id: "original-owner", is_anonymous: true };
const saved = { id: "original-owner", is_anonymous: false };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: guest }, error: null });
  mocks.linkIdentity.mockResolvedValue({ data: { url: "https://accounts.google.com/test" }, error: null });
  mocks.signInWithOAuth.mockResolvedValue({ data: { url: "https://accounts.google.com/test" }, error: null });
  mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
});
describe("Google first authentication", () => {
  it("links guests instead of creating another identity", async () => {
    expect(await startGoogle("https://example.com/auth/callback")).toMatchObject({ ok: true, mode: "link" });
    expect(mocks.linkIdentity).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "https://example.com/auth/callback",
        skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" },
      },
    });
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });
  it("uses ordinary OAuth for returning users without a current session", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
    expect(await startGoogle("https://example.com/auth/callback")).toMatchObject({ ok: true, mode: "login" });
    expect(mocks.linkIdentity).not.toHaveBeenCalled();
  });
  it("does not ask a permanent user for an email or another Google login", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: saved }, error: null });
    expect(isSavedAccount(saved)).toBe(true);
    expect(await startGoogle("https://example.com/auth/callback")).toEqual({
      ok: true,
      mode: "login",
      url: null,
    });
    expect(mocks.linkIdentity).not.toHaveBeenCalled();
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });
  it("fails safely on provider/linking errors", async () => {
    mocks.linkIdentity.mockResolvedValue({
      data: { url: null },
      error: { message: "identity already exists" },
    });
    expect(await startGoogle("https://example.com/auth/callback")).toEqual({ ok: false });
  });
  it("accepts a linked identity only if the verified UUID is unchanged", async () => {
    mocks.getUser
      .mockResolvedValueOnce({ data: { user: guest }, error: null })
      .mockResolvedValueOnce({ data: { user: saved }, error: null });
    expect(await finishGoogle(await sessionClient(), "code", "link")).toBe(true);
    mocks.getUser
      .mockResolvedValueOnce({ data: { user: guest }, error: null })
      .mockResolvedValueOnce({ data: { user: { ...saved, id: "other" } }, error: null });
    expect(await finishGoogle(await sessionClient(), "code", "link")).toBe(false);
  });
  it("rejects expired callbacks and never silently displaces a guest during login", async () => {
    expect(await finishGoogle(await sessionClient(), "code", "login")).toBe(false);
    expect(mocks.exchangeCodeForSession).not.toHaveBeenCalled();
    mocks.exchangeCodeForSession.mockResolvedValue({ error: { message: "expired" } });
    expect(await finishGoogle(await sessionClient(), "code", "link")).toBe(false);
  });
  it("requires the original session for linking; returning login may restore another device", async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    expect(await finishGoogle(await sessionClient(), "code", "link")).toBe(false);
    mocks.getUser
      .mockResolvedValueOnce({ data: { user: null }, error: null })
      .mockResolvedValueOnce({ data: { user: saved }, error: null });
    expect(await finishGoogle(await sessionClient(), "code", "login")).toBe(true);
  });
});

describe("opening an account that already exists", () => {
  const callback = "https://example.com/auth/callback";
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const withSubscription = (subscription: unknown) => ({
    client: sessionClient,
    subscription: vi.fn().mockResolvedValue(subscription),
  });
  const none = { ok: true, subscription: null };

  it("signs the guest in instead of linking, which Google's account has already refused", async () => {
    expect(await switchToExisting(callback, withSubscription(none))).toMatchObject({
      ok: true,
      mode: "switch",
    });
    expect(mocks.signInWithOAuth).toHaveBeenCalled();
    expect(mocks.linkIdentity).not.toHaveBeenCalled();
  });

  it("keeps a guest who has Plus: the subscription would be lost with them", async () => {
    const paid = { ok: true, subscription: { status: "trialing", currentPeriodEnd: nextYear } };
    expect(await switchToExisting(callback, withSubscription(paid))).toEqual({
      ok: false,
      reason: "has_plus",
    });
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("keeps the guest when their plan can't be read, in case they have Plus", async () => {
    const down = { ok: false, reason: "database_unavailable", cause: "down" };
    expect(await switchToExisting(callback, withSubscription(down))).toEqual({ ok: false });
    expect(mocks.signInWithOAuth).not.toHaveBeenCalled();
  });

  it("finishes only for a guest, and only into a permanent account", async () => {
    const other = { ...saved, id: "existing-owner" };
    const finish = async (before: object | null, after: object) => {
      mocks.getUser
        .mockReset()
        .mockResolvedValueOnce({ data: { user: before }, error: null })
        .mockResolvedValueOnce({ data: { user: after }, error: null });
      return finishGoogle(await sessionClient(), "code", "switch");
    };
    expect(await finish(guest, other)).toBe(true);
    expect(await finish(guest, { ...guest, id: "another-guest" })).toBe(false);
    expect(await finish(saved, other)).toBe(false);
    expect(await finish(null, other)).toBe(false);
  });
});
