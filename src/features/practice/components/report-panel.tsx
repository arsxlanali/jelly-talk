"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { TRIAL_DAYS } from "@/features/billing/plans";
import type { PlanState } from "@/features/billing/hooks/use-plan";
import { cast, goLabel, takesCalls, type CastId, type CharacterId } from "@/features/characters/cast";
import type { PracticeEntry } from "../schema";
import type { Shelf } from "../hooks/use-practice";
import { reportLines } from "../report-tabs";

/** One call: when it was, what it was for, and the fix to say better (or why there is none). */
function PracticeCard({ entry }: { entry: PracticeEntry }) {
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(entry.startedAt));
  return (
    <li className="jelly-surface flex flex-col gap-3 p-6 text-world-ink jelly-card jelly-panel">
      <header>
        <h4 className="font-display text-lg font-semibold">
          <time dateTime={entry.startedAt}>{date}</time>
        </h4>
        {entry.role && <p className="text-sm text-world-muted">For {entry.role}</p>}
      </header>
      {entry.fix ? (
        <>
          <p className="text-world-muted">You said: “{entry.fix.said}”</p>
          <p className="text-xl font-semibold">{entry.fix.better}</p>
        </>
      ) : (
        <p>
          {entry.status === "ready"
            ? "Nothing to fix in this call."
            : entry.status === "too_short"
              ? "A short chat. Say a little more next time."
              : "This call’s feedback couldn’t be written."}
        </p>
      )}
      <Link href={`/result/${entry.id}?with=${entry.characterId}`} className={buttonClass({ kind: "soft" })}>
        {entry.fix ? "Open report and practise" : "Open call result"}
      </Link>
    </li>
  );
}

const noCalls: Record<CharacterId, { title: string; line: string }> = {
  pip: {
    title: "No everyday chats yet",
    line: "Tell Pip about your day. Your finished call and useful phrases will appear here.",
  },
  sterling: {
    title: "No interviews yet",
    line: "Sterling runs mock job interviews for the job you’re after, then tells you what to say better.",
  },
  miso: {
    title: "No travel scenes yet",
    line: "Miso plays the waiter or the hotel desk. Get what you came for, then see what to say better.",
  },
};

type CallsProps = { friend: CharacterId; shelf: Shelf; onMore: () => void; onReload: () => void };

/** A friend's calls, newest first, with the loading, failed and empty versions of the same place. */
function Calls({ friend, shelf, onMore, onReload }: CallsProps) {
  const { state, more } = shelf;
  if (state.kind === "loading")
    return (
      <p role="status" aria-busy="true" className="jelly-surface p-6 jelly-card jelly-panel">
        Opening your practice…
      </p>
    );
  if (state.kind === "error")
    return (
      <section className="flex flex-col items-start gap-4">
        <p role="alert">Couldn’t open your practice. Check your connection and try again.</p>
        <button type="button" className={buttonClass()} onClick={onReload}>
          Try again
        </button>
      </section>
    );
  const { entries, next } = state.history;
  if (!entries.length)
    return (
      <section className="flex flex-col gap-2">
        <h3 className="font-display text-2xl font-semibold">{noCalls[friend].title}</h3>
        <p>{noCalls[friend].line}</p>
      </section>
    );
  return (
    <section aria-labelledby="past-calls" className="flex flex-col gap-4">
      <h3 id="past-calls" className="font-display text-2xl font-semibold">
        Previous calls
      </h3>
      <ol aria-labelledby="past-calls" className="flex flex-col gap-4">
        {entries.map((entry) => (
          <PracticeCard key={entry.id} entry={entry} />
        ))}
      </ol>
      {next && (
        <button
          type="button"
          className={buttonClass({ kind: "soft" })}
          disabled={more === "loading"}
          onClick={onMore}
        >
          {more === "loading" ? "Opening more…" : "Show earlier calls"}
        </button>
      )}
      {more === "error" && (
        <p role="alert">Couldn’t load earlier calls. Try again; the calls above are still here.</p>
      )}
    </section>
  );
}

/**
 * Where the tab leads: to the friend, or for a Plus friend on the free plan to the paywall. Held invisible while the
 * plan loads, so a Plus visitor never sees "Unlock" flash and the panel never changes height.
 */
function NextStep({ friend, plan }: { friend: CastId; plan: PlanState }) {
  const { name } = cast[friend];
  if (friend !== "pip" && plan !== "plus")
    return (
      <div className={`flex flex-col items-start gap-2 ${plan === "loading" ? "invisible" : ""}`}>
        <Link href={`/plus?from=locked&friend=${friend}`} className={buttonClass({ size: "lg" })}>
          Unlock {name}
        </Link>
        <p className="text-sm text-world-muted">Free for {TRIAL_DAYS} days with Plus. Cancel anytime.</p>
      </div>
    );
  return (
    <Link href={`/talk/${friend}`} className={`w-fit ${buttonClass({ size: "lg" })}`}>
      {goLabel(friend)}
    </Link>
  );
}

type PanelProps = {
  friend: CastId;
  /** The friend's calls; undefined for a friend who takes no calls (Bloop plays). */
  shelf: Shelf | undefined;
  plan: PlanState;
  onMore: () => void;
  onReload: () => void;
};

/** One friend's tab: what they practise, a line in their voice, their calls, and the way to them. */
export function ReportPanel({ friend, shelf, plan, onMore, onReload }: PanelProps) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h2 className="font-display text-3xl font-semibold">{cast[friend].mode}</h2>
        <p className="text-lg text-world-muted">{reportLines[friend]}</p>
      </header>
      {shelf && takesCalls(friend) && (
        <Calls friend={friend} shelf={shelf} onMore={onMore} onReload={onReload} />
      )}
      <NextStep friend={friend} plan={plan} />
    </div>
  );
}
