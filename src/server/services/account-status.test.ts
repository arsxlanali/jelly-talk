import { beforeEach, describe, expect, it, vi } from "vitest";
import { readAccountStatus } from "./account-status";
const getUser = vi.hoisted(() => vi.fn());
vi.mock("./visitor", () => ({ sessionClient: () => Promise.resolve({ auth: { getUser } }) }));
beforeEach(() => vi.resetAllMocks());
describe("header account status", () => {
  it("returns only a display name for a permanent user, without email, metadata or tokens", async () => {
    getUser.mockResolvedValue({
      data: {
        user: {
          id: "owner",
          is_anonymous: false,
          email: "private@example.com",
          user_metadata: { full_name: "Sana Khan", picture: "private" },
        },
      },
      error: null,
    });
    expect(await readAccountStatus()).toEqual({ ok: true, account: { status: "signed_in", name: "Sana" } });
  });
  it("passes on the user's own Google photo, and drops any other URL", async () => {
    const photo = "https://lh3.googleusercontent.com/a/ACg8ocK-photo=s96-c";
    const signedInWith = (user_metadata: unknown) =>
      getUser.mockResolvedValue({ data: { user: { is_anonymous: false, user_metadata } }, error: null });
    signedInWith({ full_name: "Sana Khan", avatar_url: photo });
    expect(await readAccountStatus()).toEqual({
      ok: true,
      account: { status: "signed_in", name: "Sana", avatarUrl: photo },
    });
    signedInWith({ full_name: "Sana Khan", picture: photo });
    expect(await readAccountStatus()).toMatchObject({ account: { avatarUrl: photo } });
    for (const odd of [
      "https://evil.example/a/photo",
      "http://lh3.googleusercontent.com/a/photo",
      `${photo}?track=1`,
      "javascript:alert(1)",
      42,
    ]) {
      signedInWith({ full_name: "Sana Khan", avatar_url: odd });
      expect(await readAccountStatus()).toEqual({ ok: true, account: { status: "signed_in", name: "Sana" } });
    }
  });
  it("finds the Google profile on the linked identity when a guest connected Google", async () => {
    const photo = "https://lh3.googleusercontent.com/a/ACg8ocK-linked=s96-c";
    getUser.mockResolvedValue({
      data: {
        user: {
          is_anonymous: false,
          user_metadata: {},
          identities: [
            { provider: "anonymous", identity_data: {} },
            {
              provider: "google",
              identity_data: { full_name: "Sana Khan", avatar_url: photo, email: "x@y.z" },
            },
          ],
        },
      },
      error: null,
    });
    expect(await readAccountStatus()).toEqual({
      ok: true,
      account: { status: "signed_in", name: "Sana", avatarUrl: photo },
    });
  });
  it("recognizes anonymous sessions and missing sessions as guest, without creating a user", async () => {
    getUser.mockResolvedValue({
      data: { user: { is_anonymous: true, user_metadata: { full_name: "Fake name" } } },
      error: null,
    });
    expect(await readAccountStatus()).toEqual({ ok: true, account: { status: "guest" } });
    getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
    expect(await readAccountStatus()).toEqual({ ok: true, account: { status: "guest" } });
  });
  it("does not pretend the user is signed out during an outage", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthRetryableFetchError" } });
    expect(await readAccountStatus()).toEqual({ ok: false });
  });
  it("uses a neutral label for malformed metadata and bounds long names", async () => {
    getUser.mockResolvedValue({
      data: { user: { is_anonymous: false, user_metadata: { full_name: 42 } } },
      error: null,
    });
    expect(await readAccountStatus()).toEqual({
      ok: true,
      account: { status: "signed_in", name: "Your account" },
    });
    getUser.mockResolvedValue({
      data: { user: { is_anonymous: false, user_metadata: { name: "a".repeat(200) } } },
      error: null,
    });
    expect(await readAccountStatus()).toEqual({
      ok: true,
      account: { status: "signed_in", name: "a".repeat(80) },
    });
  });
});
