"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import type { CharacterId } from "@/features/characters/cast";
import { fixSchema } from "@/features/feedback/schema";

const memoryResponseSchema = z.object({ fix: fixSchema.pick({ said: true, better: true }).nullable() });
export type RememberedFix = z.infer<typeof memoryResponseSchema>["fix"];

/**
 * The phrase this character will bring back into the call, for the line under their invite. Null until it arrives,
 * and null for good on a first visit or any failure: memory is an extra, so nothing waits on it or shows an error.
 */
export function useCallMemory(character: CharacterId): RememberedFix {
  const [fix, setFix] = useState<RememberedFix>(null);
  useEffect(() => {
    const controller = new AbortController();
    const read = async () => {
      try {
        const response = await fetch(`/api/voice/memory?with=${character}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const parsed = memoryResponseSchema.safeParse(await response.json());
        if (parsed.success && !controller.signal.aborted) setFix(parsed.data.fix);
      } catch {
        // Offline or aborted: the invite simply shows without a memory.
      }
    };
    void read();
    return () => controller.abort();
  }, [character]);
  return fix;
}
