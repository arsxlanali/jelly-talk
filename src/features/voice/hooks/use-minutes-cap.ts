"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import type { PlanState } from "@/features/billing/hooks/use-plan";
import { minutesCapSchema, type MinutesCap } from "@/features/billing/plans";

const responseSchema = z.object({ cap: minutesCapSchema.nullable() });

/** Offline or broken counts as minutes left: the server checks again when the call starts. */
async function fetchCap(): Promise<MinutesCap | undefined> {
  try {
    const response = await fetch("/api/voice/cap", { cache: "no-store" });
    return responseSchema.safeParse(await response.json()).data?.cap ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * The limit that would refuse a call now, so the friend's card can say so before a setup and the mic prompt. Asked
 * again after a call, and when the visitor comes back to the tab: the minutes may have returned since.
 */
export function useMinutesCap(plan: PlanState, inCall: boolean): MinutesCap | undefined {
  const [cap, setCap] = useState<MinutesCap>();

  useEffect(() => {
    if (inCall) return;
    let stopped = false;
    const ask = async () => {
      const next = await fetchCap();
      if (!stopped) setCap(next);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void ask();
    };
    void ask();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [inCall]);

  // What to do about it differs on Free and Plus, so nothing is said until the plan is known.
  return plan === "loading" ? undefined : cap;
}
