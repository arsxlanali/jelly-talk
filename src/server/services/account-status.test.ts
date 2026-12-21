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
