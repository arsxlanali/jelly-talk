import type { CharacterId } from "@/features/characters/cast";
import { track } from "@/lib/analytics";
import type { BrowserEvents } from "@/lib/analytics-events";

export type EndedBy = BrowserEvents["call_ended"]["ended_by"];

/**
 * One call's two product events: a start once it is live, then one end, however many ways it is torn down. A call
 * that never went live (mic blocked, refused, hung up while connecting) reports neither.
 */
export class CallReport {
  private liveSince: number | undefined;

  constructor(private readonly character: CharacterId) {}

  started(isAnonymous: boolean): void {
    this.liveSince = performance.now();
    track("call_started", { character: this.character, is_anonymous: isAnonymous });
  }

  ended(by: EndedBy): void {
    if (this.liveSince === undefined) return;
    const seconds = Math.round((performance.now() - this.liveSince) / 1000);
    this.liveSince = undefined;
    track("call_ended", { character: this.character, seconds, ended_by: by });
  }
}
