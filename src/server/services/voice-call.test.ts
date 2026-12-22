import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JobBrief } from "@/features/characters/interview";
import type { LastInterview, RememberedFix } from "@/server/db/sessions";
import type { readIpCalls, ReservationLimits, Reservation } from "@/server/db/usage";
import type { FlashRun } from "./flash-model";
import {
  clientIp,
  hashIp,
  ipBucket,
  ipMayStartCall,
  IP_CALLS_PER_DAY,
  startVoiceCall,
  WORST_USD_PER_MINUTE,
} from "./voice-call";
import type { VoiceSession } from "./voice-session";

const now = new Date("2026-12-20T12:00:00.000Z");
const caller = {
  character: "pip",
  userId: "user-1",
  plan: "free",
  ip: "203.0.113.7",
  requestId: "req-1",
} as const;
const jobBrief: JobBrief = {
  company: "St Mary's Hospital",
  requirements: ["Night shifts on a surgical ward", "Clear handovers"],
  focus: "Calm, safe care for patients after surgery.",
};
let briefRun: FlashRun<JobBrief> = {
  ok: true,
  data: jobBrief,
  costUsd: 0.001,
  tokens: { input: 600, output: 120 },
  ms: 900,
};
const minted: VoiceSession = {
  ok: true,
  token: "auth_tokens/abc",
  model: "model",
  apiVersion: "v1alpha",
  maxSeconds: 180,
  expiresAt: "2026-12-20T12:03:30.000Z",
};

type Recorded = { ok: true; id: string } | { ok: false; reason: "database_unavailable"; cause: string };
const sessionId = "8f1c2e9a-4b7d-4c1e-9a2b-3d4e5f6a7b8c";

function deps(
  reservation: Reservation,
  session: VoiceSession = minted,
  recorded: Recorded = { ok: true, id: sessionId },
) {
  return {
    reserve: vi.fn((_user: string, _ipHash: string, _limits: ReservationLimits) =>
      Promise.resolve(reservation),
    ),
    release: vi.fn(() => Promise.resolve(true)),
    mint: vi.fn(() => Promise.resolve(session)),
    record: vi.fn(() => Promise.resolve(recorded)),
    brief: vi.fn(() => Promise.resolve(briefRun)),
    lastInterview: vi.fn(() => Promise.resolve<LastInterview | undefined>(undefined)),
    lastFix: vi.fn((_user: string, _character: string) =>
      Promise.resolve<RememberedFix | undefined>(undefined),
    ),
    addSpend: vi.fn(() => Promise.resolve(true)),
  };
}

beforeEach(() => {
  vi.stubEnv("SPEND_CEILING_USD_DAILY", "5");
  vi.stubEnv("IP_HASH_SALT", "a-test-salt-of-enough-length");
});
afterEach(() => vi.unstubAllEnvs());

describe("clientIp", () => {
  it("takes the leftmost X-Forwarded-For entry, the one Vercel sets for the client", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("groups requests without the header together instead of letting each one through", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("ipBucket", () => {
  it("keeps an IPv4 address as it is, also when it comes IPv4-mapped", () => {
    expect(ipBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(ipBucket("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("puts every address of one IPv6 /64 in the same bucket, however it is written", () => {
    expect(ipBucket("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:0db8:0001:0002::1")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:db8:1:2::1%eth0")).toBe("2001:db8:1:2::/64");
  });

  it("keeps different /64s apart, also when '::' sits inside the prefix", () => {
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipBucket("2001:db8:0:1::1")).not.toBe(ipBucket("2001:db8::1"));
  });

  it("leaves anything that isn't an IPv6 address alone", () => {
    expect(ipBucket("unknown")).toBe("unknown");
  });
});

describe("ipMayStartCall", () => {
  const reads = (read: Awaited<ReturnType<typeof readIpCalls>>) => ({
    readIpCalls: vi.fn().mockResolvedValue(read),
  });

  it("lets an address with free starts left get a new visitor", async () => {
    expect(await ipMayStartCall("203.0.113.7", reads({ ok: true, calls: IP_CALLS_PER_DAY - 1 }), now)).toBe(
      true,
    );
  });

  it("stops an address that used today's free starts before a new visitor is made", async () => {
    const d = reads({ ok: true, calls: IP_CALLS_PER_DAY });
    expect(await ipMayStartCall("2001:db8:1:2::5", d, now)).toBe(false);
    expect(d.readIpCalls).toHaveBeenCalledWith(
      hashIp("2001:db8:1:2::/64", "a-test-salt-of-enough-length", now),
      now,
    );
  });

  it("leaves the decision to the reservation when the count can't be read", async () => {
    expect(
      await ipMayStartCall(
        "203.0.113.7",
        reads({ ok: false, reason: "database_unavailable", cause: "x" }),
        now,
      ),
    ).toBe(true);
  });
});

describe("hashIp", () => {
  it("is stable within a day and different the next, and never contains the address", () => {
    const today = hashIp("203.0.113.7", "salt", now);
    expect(hashIp("203.0.113.7", "salt", new Date("2026-12-20T23:59:00.000Z"))).toBe(today);
    expect(hashIp("203.0.113.7", "salt", new Date("2026-12-21T00:00:00.000Z"))).not.toBe(today);
    expect(today).not.toContain("203.0.113.7");
  });
});

describe("startVoiceCall", () => {
  it("asks for one free call against the daily cap, the IP limit and free's half of the spend ceiling", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 });
    await startVoiceCall(caller, d, now);
    expect(d.reserve).toHaveBeenCalledWith("user-1", hashIp(caller.ip, "a-test-salt-of-enough-length", now), {
      wantSeconds: 180,
      minSeconds: 30,
      userCapSeconds: 180,
      monthCapSeconds: undefined,
      ipCapCalls: IP_CALLS_PER_DAY,
      usdPerSecond: WORST_USD_PER_MINUTE / 60,
      ceilingUsd: 5,
      freeCeilingUsd: 2.5,
    });
  });

  it("counts a free caller's whole IPv6 /64 as one address", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 });
    await startVoiceCall({ ...caller, ip: "2001:db8:1:2:aaaa::1" }, d, now);
    await startVoiceCall({ ...caller, ip: "2001:db8:1:2:bbbb::9" }, d, now);
    expect(d.reserve.mock.calls[0]?.[1]).toBe(d.reserve.mock.calls[1]?.[1]);
  });

  it("asks for a longer call from the monthly pool on Plus, with a daily ceiling", async () => {
    const d = deps({ ok: true, seconds: 600, usd: 1 });
    await startVoiceCall({ ...caller, plan: "plus" }, d, now);
    expect(d.reserve).toHaveBeenCalledWith(
      "user-1",
      expect.any(String),
      expect.objectContaining({
        wantSeconds: 600,
        userCapSeconds: 900,
        monthCapSeconds: 7200,
        ipCapCalls: 40,
      }),
    );
    // Plus is checked against the whole ceiling, never free's share.
    expect(d.reserve.mock.calls[0]?.[2].freeCeilingUsd).toBeUndefined();
  });

  it("mints a token for exactly the seconds the database granted", async () => {
    const d = deps({ ok: true, seconds: 95, usd: 0.16 });
    const start = await startVoiceCall(caller, d, now);
    expect(d.mint).toHaveBeenCalledWith(
      "pip",
      { requestId: "req-1", seconds: 95, interview: undefined },
      now,
    );
    expect(start.ok && start.grant.token).toBe("auth_tokens/abc");
  });

  it.each(["month_cap_reached", "cap_reached", "ip_limited", "spend_ceiling"] as const)(
    "never mints when refused for %s, and says why",
    async (reason) => {
      const d = deps({ ok: false, reason });
      expect(await startVoiceCall(caller, d, now)).toEqual({ ok: false, reason });
      expect(d.mint).not.toHaveBeenCalled();
    },
  );

  it("fails closed when the guard can't be checked", async () => {
    const d = deps({ ok: false, reason: "database_unavailable", cause: "timeout" });
    expect(await startVoiceCall(caller, d, now)).toEqual({ ok: false, reason: "unavailable" });
    expect(d.mint).not.toHaveBeenCalled();
  });

  it("gives the reservation back when no token was issued, so an outage doesn't eat the free call", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 }, { ok: false, reason: "provider_unavailable" });
    expect(await startVoiceCall(caller, d, now)).toEqual({ ok: false, reason: "unavailable" });
    expect(d.release).toHaveBeenCalledWith(
      "user-1",
      hashIp(caller.ip, "a-test-salt-of-enough-length", now),
      180,
      0.3,
      true,
    );
  });

  it("records the call and hands the browser its session id with the token", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 });
    const start = await startVoiceCall(caller, d, now);
    expect(d.record).toHaveBeenCalledWith({
      userId: "user-1",
      characterId: "pip",
      interview: undefined,
      seconds: 180,
      expiresAt: minted.ok ? minted.expiresAt : "",
    });
    expect(start.ok && start.grant.sessionId).toBe(sessionId);
  });

  it("gives the reservation back if the call can't be recorded, since its token is never handed out", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 }, minted, {
      ok: false,
      reason: "database_unavailable",
      cause: "timeout",
    });
    expect(await startVoiceCall(caller, d, now)).toEqual({ ok: false, reason: "unavailable" });
    expect(d.release).toHaveBeenCalledOnce();
  });

  it("keeps the reservation once a token exists: a hang-up is not refunded", async () => {
    const d = deps({ ok: true, seconds: 180, usd: 0.3 });
    await startVoiceCall(caller, d, now);
    expect(d.release).not.toHaveBeenCalled();
  });

  describe("Pip's memory", () => {
    const fix = { said: "I go to market yesterday", better: "I went to the market yesterday" };

    it("gives Pip the top fix from the learner's last chat with him, on Free too", async () => {
      const d = deps({ ok: true, seconds: 180, usd: 0.3 });
      d.lastFix.mockResolvedValueOnce(fix);
      await startVoiceCall(caller, d, now);
      expect(d.lastFix).toHaveBeenCalledWith("user-1", "pip");
      expect(d.mint).toHaveBeenCalledWith("pip", expect.objectContaining({ lastFix: fix }), now);
    });

    it("passes the learner's chosen topic to Pip's token", async () => {
      const d = deps({ ok: true, seconds: 180, usd: 0.3 });
      await startVoiceCall({ ...caller, topic: "work" }, d, now);
      expect(d.mint).toHaveBeenCalledWith("pip", expect.objectContaining({ topic: "work" }), now);
    });

    it("starts a first call with no memory", async () => {
      const d = deps({ ok: true, seconds: 180, usd: 0.3 });
      await startVoiceCall(caller, d, now);
      expect(d.mint).toHaveBeenCalledWith("pip", expect.objectContaining({ lastFix: undefined }), now);
    });

    it("never reads memory for a refused call", async () => {
      const d = deps({ ok: false, reason: "cap_reached" });
      await startVoiceCall(caller, d, now);
      expect(d.lastFix).not.toHaveBeenCalled();
    });
  });

  describe("Sterling, a Plus character", () => {
    const interview = { role: "Software engineer", level: "mid" } as const;
    const sterling = { ...caller, character: "sterling", interview } as const;

    it("refuses a free visitor before reserving anything", async () => {
      const d = deps({ ok: true, seconds: 180, usd: 0.3 });
      expect(await startVoiceCall(sterling, d, now)).toEqual({ ok: false, reason: "not_entitled" });
      expect(d.reserve).not.toHaveBeenCalled();
      expect(d.mint).not.toHaveBeenCalled();
    });

    it("gives Plus his interview: the role reaches the token and the stored call", async () => {
      const d = deps({ ok: true, seconds: 600, usd: 1 });
      const start = await startVoiceCall({ ...sterling, plan: "plus" }, d, now);
      expect(start.ok).toBe(true);
      expect(d.mint).toHaveBeenCalledWith(
        "sterling",
        { requestId: "req-1", seconds: 600, interview, last: undefined, lastFix: undefined },
        now,
      );
      expect(d.record).toHaveBeenCalledWith(expect.objectContaining({ characterId: "sterling", interview }));
    });

    it("boils a pasted job ad down to a brief: Sterling and the stored call get the brief, never the raw ad", async () => {
      briefRun = { ok: true, data: jobBrief, costUsd: 0.001, tokens: { input: 600, output: 120 }, ms: 900 };
      const d = deps({ ok: true, seconds: 600, usd: 1 });
      const jobAd = "We are hiring a night nurse for our surgical ward…";
      await startVoiceCall({ ...sterling, plan: "plus", interview: { ...interview, jobAd } }, d, now);
      expect(d.brief).toHaveBeenCalledWith(jobAd, "Software engineer");
      const withBrief = { ...interview, brief: jobBrief };
      expect(d.mint).toHaveBeenCalledWith(
        "sterling",
        { requestId: "req-1", seconds: 600, interview: withBrief, last: undefined, lastFix: undefined },
        now,
      );
      expect(d.record).toHaveBeenCalledWith(expect.objectContaining({ interview: withBrief }));
      expect(d.addSpend).toHaveBeenCalledWith(0.001);
    });

    it("still starts the interview if the brief fails, and counts what the failed call cost", async () => {
      briefRun = { ok: false, cause: "timed out", costUsd: 0.0004, ms: 6000 };
      const d = deps({ ok: true, seconds: 600, usd: 1 });
      const start = await startVoiceCall(
        { ...sterling, plan: "plus", interview: { ...interview, jobAd: "An ad" } },
        d,
        now,
      );
      expect(start.ok).toBe(true);
      expect(d.record).toHaveBeenCalledWith(expect.objectContaining({ interview }));
      expect(d.addSpend).toHaveBeenCalledWith(0.0004);
    });

    it("gives Sterling his notes from the learner's last interview, and skips the brief without an ad", async () => {
      const last: LastInterview = {
        role: "Nurse",
        fixes: [{ said: "I am working there since 2021", better: "I've worked there since 2021" }],
        nextTime: "Open with one sentence on who you are.",
      };
      const d = deps({ ok: true, seconds: 600, usd: 1 });
      d.lastInterview.mockResolvedValueOnce(last);
      await startVoiceCall({ ...sterling, plan: "plus" }, d, now);
      expect(d.brief).not.toHaveBeenCalled();
      expect(d.mint).toHaveBeenCalledWith("sterling", expect.objectContaining({ last }), now);
      expect(d.lastFix).not.toHaveBeenCalled();
    });
  });

  describe("Miso, a Plus character with scenes", () => {
    const miso = { ...caller, character: "miso", scene: "hotel" } as const;

    it("refuses a free visitor before reserving anything", async () => {
      const d = deps({ ok: true, seconds: 180, usd: 0.3 });
      expect(await startVoiceCall(miso, d, now)).toEqual({ ok: false, reason: "not_entitled" });
      expect(d.reserve).not.toHaveBeenCalled();
    });

    it("asks for five minutes, not the plan's ten, and every other limit stays the plan's", async () => {
      const d = deps({ ok: true, seconds: 300, usd: 0.5 });
      await startVoiceCall({ ...miso, plan: "plus" }, d, now);
      expect(d.reserve.mock.calls[0]?.[2]).toMatchObject({ wantSeconds: 300, userCapSeconds: 900 });
    });

    it("gives the scene to his token and stores it with the call", async () => {
      const d = deps({ ok: true, seconds: 300, usd: 0.5 });
      await startVoiceCall({ ...miso, plan: "plus" }, d, now);
      expect(d.mint).toHaveBeenCalledWith(
        "miso",
        expect.objectContaining({ scene: "hotel", seconds: 300 }),
        now,
      );
      expect(d.record).toHaveBeenCalledWith(expect.objectContaining({ characterId: "miso", scene: "hotel" }));
      expect(d.lastFix).not.toHaveBeenCalled();
    });
  });
});
