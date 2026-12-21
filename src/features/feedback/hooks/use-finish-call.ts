"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CastId } from "@/features/characters/cast";
import type { TranscriptLine } from "@/features/voice/call-log";

export type FinishState = "idle" | "writing" | "failed";

/** Ways a call ends that still leave something worth feedback: hung up, timed out, or dropped mid-call. */
const finishedTalking = (status: string, failure: string | undefined) =>
  status === "ended" || (status === "failed" && (failure === "lost" || failure === "expired"));

type Call = { status: string; failure?: string; sessionId?: string; lines: readonly TranscriptLine[] };

/**
 * When a call ends, sends its transcript to the server (which writes the feedback) and opens the result screen. Each
 * call is sent once; if the request fails (offline), `retry` sends it again with the transcript still in memory.
 */
export function useFinishCall({ status, failure, sessionId, lines }: Call, caller: CastId) {
  const router = useRouter();
  const [state, setState] = useState<FinishState>("idle");
  const sent = useRef<string>(undefined);

  const send = useCallback(
    async (id: string, transcript: readonly TranscriptLine[]) => {
      setState("writing");
      try {
        const response = await fetch(`/api/sessions/${id}/finish`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript }),
        });
        // The result screen shows every outcome (ready, too short, a failed model run with its retry).
        // `with` only paints the caller's world before the result loads; the stored call decides after that.
        if (response.ok) return router.push(`/result/${id}?with=${caller}`);
      } catch {
        // Offline or the connection dropped: stay here, with the transcript, and offer a retry.
      }
      setState("failed");
    },
    [router, caller],
  );

  useEffect(() => {
    if (!sessionId || sent.current === sessionId || !finishedTalking(status, failure)) return;
    sent.current = sessionId;
    void send(sessionId, lines);
  }, [status, failure, sessionId, lines, send]);

  const retry = useCallback(() => {
    if (sessionId) void send(sessionId, lines);
  }, [sessionId, lines, send]);

  return { state, retry };
}
