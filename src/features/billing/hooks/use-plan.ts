"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

const planResponseSchema = z.object({ plan: z.enum(["free", "plus"]) });

/** Loading until the server answers; offline or broken counts as free (the server checks again anyway). */
export type PlanState = "loading" | "free" | "plus";

async function fetchPlan(): Promise<"free" | "plus"> {
  try {
    const response = await fetch("/api/plan", { cache: "no-store" });
    const parsed = planResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data.plan : "free";
  } catch {
    return "free";
  }
}

/**
 * The visitor's plan, for what the page shows (locks, the full report, the paywall). With `waitForPlus` it keeps
 * asking every 1.5 s until Plus arrives or `attempts` run out: the webhook usually lands within a few seconds of
 * checkout, and the success redirect itself proves nothing.
 */
export function usePlan({ waitForPlus = false, attempts = 20 } = {}) {
  const [plan, setPlan] = useState<PlanState>("loading");
  const [gaveUp, setGaveUp] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (left: number) => {
      const next = await fetchPlan();
      if (stopped) return;
      if (next === "plus" || !waitForPlus) return setPlan(next);
      if (left <= 1) return setGaveUp(true);
      timer = setTimeout(() => void ask(left - 1), 1500);
    };
    void ask(attempts);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waitForPlus, attempts, round]);

  const checkAgain = () => {
    setGaveUp(false);
    setRound((r) => r + 1);
  };
  return { plan, gaveUp, checkAgain };
}
