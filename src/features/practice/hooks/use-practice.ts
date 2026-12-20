"use client";

import { useCallback, useEffect, useState } from "react";
import { practiceHistorySchema, type PracticeHistory, type HistoryCursor } from "../schema";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; history: PracticeHistory };
async function readHistory(cursor?: HistoryCursor, signal?: AbortSignal) {
  const query = cursor ? `?${new URLSearchParams(cursor)}` : "";
  const response = await fetch(`/api/practice${query}`, { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return practiceHistorySchema.parse(await response.json());
}

export function usePractice() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const [moreState, setMoreState] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => {
    const controller = new AbortController();
    void readHistory(undefined, controller.signal)
      .then((history) => {
        if (!controller.signal.aborted) setState({ kind: "ready", history });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "error" });
      });
    return () => controller.abort();
  }, [version]);
  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setMoreState("idle");
    setVersion((n) => n + 1);
  }, []);
  const more = async () => {
    if (state.kind !== "ready" || !state.history.next || moreState === "loading") return;
    setMoreState("loading");
    try {
      const next = await readHistory(state.history.next);
      setState({ kind: "ready", history: { ...next, entries: [...state.history.entries, ...next.entries] } });
      setMoreState("idle");
    } catch {
      setMoreState("error");
    }
  };
  return { state, reload, more, moreState };
}
