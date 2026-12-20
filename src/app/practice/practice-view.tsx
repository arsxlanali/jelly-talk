"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { cast } from "@/features/characters/cast";
import { GoogleAccount, SignOut } from "@/features/practice/components/account-form";
import { usePractice } from "@/features/practice/hooks/use-practice";
import type { PracticeEntry } from "@/features/practice/schema";
import { continueWithGoogle, signOutAccount } from "./actions";

function PracticeCard({ entry }: { entry: PracticeEntry }) {
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(entry.startedAt));
  return (
    <li className="jelly-surface flex flex-col gap-3 p-6 jelly-card jelly-panel">
      <p className="text-sm text-world-muted">
        <time dateTime={entry.startedAt}>{date}</time> · {cast[entry.characterId].name}
      </p>
      {entry.fix ? (
        <>
          <p className="text-world-muted">You said: “{entry.fix.said}”</p>
          <p className="text-xl font-semibold">{entry.fix.better}</p>
        </>
      ) : (
        <p>
          {entry.status === "too_short"
            ? "A short chat. Say a little more next time."
            : "This call’s feedback couldn’t be written."}
        </p>
      )}
      <Link href={`/result/${entry.id}?with=${entry.characterId}`} className={buttonClass({ kind: "soft" })}>
        {entry.status === "ready" ? "Open report and practise" : "Open call result"}
      </Link>
    </li>
  );
}

export function PracticeView() {
  const { state, reload, more, moreState } = usePractice();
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
        <button type="button" className={buttonClass()} onClick={reload}>
          Try again
        </button>
      </section>
    );
  const { history } = state;
  return (
    <>
      {history.account === "saved" ? (
        <p role="status" className="text-world-muted">
          Your practice is saved to your account.
        </p>
      ) : (
        <GoogleAccount guest={history.account === "guest"} action={continueWithGoogle} />
      )}
      {history.account === "saved" && <SignOut action={signOutAccount} />}
      {history.entries.length ? (
        <section aria-labelledby="past-calls" className="flex flex-col gap-4">
          <h2 id="past-calls" className="font-display text-2xl font-semibold">
            Previous calls
          </h2>
          <ol aria-label="Previous calls" className="flex flex-col gap-4">
            {history.entries.map((entry) => (
              <PracticeCard key={entry.id} entry={entry} />
            ))}
          </ol>
          {history.next && (
            <button
              type="button"
              className={buttonClass({ kind: "soft" })}
              disabled={moreState === "loading"}
              onClick={() => void more()}
            >
              {moreState === "loading" ? "Opening more…" : "Show earlier calls"}
            </button>
          )}
          {moreState === "error" && (
            <p role="alert">Couldn’t load earlier calls. Try again; the calls above are still here.</p>
          )}
        </section>
      ) : (
        <section className="flex flex-col items-start gap-4">
          <h2 className="font-display text-2xl font-semibold">Your next conversation starts here</h2>
          <p>Talk to Pip about your day. Your finished call and useful phrases will appear here.</p>
        </section>
      )}
      <Link href="/talk/pip" className={buttonClass({ size: "lg" })}>
        Talk to Pip
      </Link>
    </>
  );
}
