"use client";

import { useCallback, useEffect, useState } from "react";
import { characterIdSchema, type CharacterId } from "@/features/characters/cast";
import { practiceHistorySchema, type PracticeHistory, type PracticeQuery } from "../schema";

export type ShelfState =
  { kind: "loading" } | { kind: "error" } | { kind: "ready"; history: PracticeHistory };
type MoreState = "idle" | "loading" | "error";
/** One friend's reports: their calls, newest first, and whether more are being opened. */
export type Shelf = { state: ShelfState; more: MoreState };

async function readHistory({ cursor, character }: PracticeQuery, signal?: AbortSignal) {
  const params = new URLSearchParams({ ...cursor, ...(character && { character }) });
  const response = await fetch(`/api/practice?${params}`, { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return practiceHistorySchema.parse(await response.json());
}

const reporting = characterIdSchema.options;
const opening: Record<CharacterId, Shelf> = {
  pip: { state: { kind: "loading" }, more: "idle" },
  sterling: { state: { kind: "loading" }, more: "idle" },
  miso: { state: { kind: "loading" }, more: "idle" },
};

/**
 * Every friend's reports at once (only friends who take calls have any), so a tab switch shows its calls straight
 * away instead of a loading line in the middle of the slide.
 */
export function usePractice() {
  const [shelves, setShelves] = useState(opening);
  const [version, setVersion] = useState(0);
  const put = useCallback((character: CharacterId, shelf: Partial<Shelf>) => {
    setShelves((all) => ({ ...all, [character]: { ...all[character], ...shelf } }));
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    for (const character of reporting)
      void readHistory({ character }, controller.signal)
        .then((history) => {
          if (!controller.signal.aborted) put(character, { state: { kind: "ready", history } });
        })
        .catch(() => {
          if (!controller.signal.aborted) put(character, { state: { kind: "error" } });
        });
    return () => controller.abort();
  }, [version, put]);
  const reload = useCallback(() => {
    setShelves(opening);
    setVersion((n) => n + 1);
  }, []);
  const more = async (character: CharacterId) => {
    const { state, more: moreState } = shelves[character];
    if (state.kind !== "ready" || !state.history.next || moreState === "loading") return;
    put(character, { more: "loading" });
    try {
      const next = await readHistory({ cursor: state.history.next, character });
      const entries = [...state.history.entries, ...next.entries];
      put(character, { state: { kind: "ready", history: { ...next, entries } }, more: "idle" });
    } catch {
      put(character, { more: "error" });
    }
  };
  return { shelves, reload, more };
}
