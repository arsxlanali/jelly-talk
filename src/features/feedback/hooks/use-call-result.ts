"use client";

import { useCallback, useEffect, useState } from "react";
import { characterIdSchema } from "@/features/characters/cast";
import { track } from "@/lib/analytics";
import { callResultSchema, type CallResult } from "../schema";

export type ResultState =
  | { kind: "loading" }
  | { kind: "result"; result: CallResult }
  | { kind: "not_found" }
  /** Couldn't load, or the feedback took far longer than it should. */
  | { kind: "error" };

/** While the feedback is being written, ask again this often, for at most this long (the model times out at 15 s). */
const POLL_MS = 1500;
const MAX_POLLS = 20;

async function fetchResult(id: string): Promise<ResultState> {
  try {
    const response = await fetch(`/api/sessions/${id}`, { cache: "no-store" });
    if (response.status === 404) return { kind: "not_found" };
    if (!response.ok) return { kind: "error" };
    const parsed = callResultSchema.safeParse(await response.json());
    return parsed.success ? { kind: "result", result: parsed.data } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

/** The moment of value in the funnel: only how the result turned out, never what is in it. */
function trackViewed(state: ResultState): void {
  if (state.kind !== "result" || state.result.status === "writing") return;
  const character = characterIdSchema.safeParse(state.result.characterId);
  if (character.success) track("result_viewed", { character: character.data, status: state.result.status });
}

/**
 * One call's result for the result screen: loads it, waits while the feedback is still being written, and can ask the
 * server to write it again after a failed run (it uses the transcript it stored, so nothing is sent).
 */
export function useCallResult(id: string) {
  const [state, setState] = useState<ResultState>({ kind: "loading" });
  const [load, setLoad] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    const poll = async () => {
      const next = await fetchResult(id);
      if (stopped) return;
      const writing = next.kind === "result" && next.result.status === "writing";
      if (writing && polls >= MAX_POLLS) return setState({ kind: "error" });
      setState(next);
      if (writing) {
        polls += 1;
        timer = setTimeout(() => void poll(), POLL_MS);
      } else {
        trackViewed(next);
      }
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, load]);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setLoad((n) => n + 1);
  }, []);

  const writeAgain = useCallback(async () => {
    setState({ kind: "loading" });
    await fetch(`/api/sessions/${id}/finish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: [] }),
    }).catch(() => undefined);
    setLoad((n) => n + 1);
  }, [id]);

  return { state, reload, writeAgain };
}
