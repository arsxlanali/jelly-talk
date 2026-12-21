"use client";

import { useCallback, useEffect, useState } from "react";
import { practiceHistorySchema, type PracticeHistory, type PracticeQuery } from "../schema";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; history: PracticeHistory };
async function readHistory({ cursor, character }: PracticeQuery, signal?: AbortSignal) {
  const params = new URLSearchParams({ ...cursor, ...(character && { character }) });
  const query = params.size ? `?${params}` : "";
  const response = await fetch(`/api/practice${query}`, { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return practiceHistorySchema.parse(await response.json());
}

type Niche = PracticeQuery["character"];

/** The history, all of it or one niche; choosing a niche starts again from that niche's newest call. */
export function usePractice() {
  const [character, setCharacter] = useState<Niche>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const [moreState, setMoreState] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => {
    const controller = new AbortController();
    void readHistory({ character }, controller.signal)
      .then((history) => {
        if (!controller.signal.aborted) setState({ kind: "ready", history });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "error" });
      });
    return () => controller.abort();
  }, [version, character]);
  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setMoreState("idle");
    setVersion((n) => n + 1);
  }, []);
  const more = async () => {
    if (state.kind !== "ready" || !state.history.next || moreState === "loading") return;
    setMoreState("loading");
    try {
      const next = await readHistory({ cursor: state.history.next, character });
      setState({ kind: "ready", history: { ...next, entries: [...state.history.entries, ...next.entries] } });
      setMoreState("idle");
    } catch {
      setMoreState("error");
    }
  };
  const show = (niche: Niche) => {
    if (niche === character) return;
    setState({ kind: "loading" });
    setMoreState("idle");
    setCharacter(niche);
  };
  return { state, reload, more, moreState, character, show };
}
