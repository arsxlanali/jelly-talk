"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import type { PlanState } from "@/features/billing/hooks/use-plan";
import { minutesLeftSchema, type MinutesLeft } from "@/features/billing/minutes";

const responseSchema = z.object({ minutes: minutesLeftSchema.nullable() });

/** Undefined when offline or broken: the page says nothing, and the server checks when the call starts. */
async function fetchMinutes(): Promise<MinutesLeft | undefined> {
  try {
    const response = await fetch("/api/voice/minutes", { cache: "no-store" });
    return responseSchema.safeParse(await response.json()).data?.minutes ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * What the visitor has left to talk, so the friend's card can say so before a setup and the mic prompt. Asked again
 * after a call, and when the visitor comes back to the tab: the minutes may have returned since.
 */
export function useMinutesLeft(plan: PlanState, inCall: boolean): MinutesLeft | undefined {
  const [minutes, setMinutes] = useState<MinutesLeft>();

  useEffect(() => {
    if (inCall) return;
    let stopped = false;
    const ask = async () => {
      const next = await fetchMinutes();
      if (!stopped) setMinutes(next);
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

  // What to say about it differs on Free and Plus, so nothing is said until the plan is known.
  return plan === "loading" ? undefined : minutes;
}
