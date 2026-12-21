"use client";

import { choiceChipClass } from "@/components/ui/choice-chip";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, Suspense } from "react";
import { buttonClass } from "@/components/ui/button";
import { cast, characterIdSchema, type CharacterId } from "@/features/characters/cast";
import { JellyPoster } from "@/features/jelly/components/jelly-poster";
import { GoogleAccount } from "@/features/practice/components/account-form";
import { ExistingAccount } from "@/features/practice/components/existing-account";
import { usePractice } from "@/features/practice/hooks/use-practice";
import type { PracticeEntry } from "@/features/practice/schema";
import { continueWithGoogle, openExistingAccount } from "@/app/auth/actions";

/** The niches someone can practise today, in the order of the cast. */
const niches = characterIdSchema.options;

/** Each call wears its character's world, so a list of interviews never reads like a list of chats. */
function PracticeCard({ entry }: { entry: PracticeEntry }) {
  const character = cast[entry.characterId];
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(entry.startedAt));
  return (
    <li
      data-world={entry.characterId}
      className="jelly-surface flex flex-col gap-3 p-6 text-world-ink jelly-card jelly-panel"
    >
      <header className="flex items-center gap-3">
        {/* The poster's frame leaves room for the floor and the squash: drawn big, it overlaps its own margin. */}
        <JellyPoster id={`practice-${entry.id}`} look={character.look} className="-m-3 size-20 shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold">
            {character.mode} with {character.name}
          </h3>
          <p className="text-sm text-world-muted">
            <time dateTime={entry.startedAt}>{date}</time>
            {entry.role && <> · for {entry.role}</>}
          </p>
        </div>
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

const chipClass = `${choiceChipClass} gap-2`;

/** All calls, or one character's niche. Toggle buttons, not tabs: the list below is the same list, narrowed. */
function NicheFilter({ shown, onShow }: { shown?: CharacterId; onShow: (niche?: CharacterId) => void }) {
  const chip = (label: string, niche?: CharacterId) => (
    <button
      type="button"
      aria-pressed={shown === niche}
      data-chosen={shown === niche || undefined}
      className={chipClass}
      onClick={() => onShow(niche)}
    >
      {niche && <span data-world={niche} aria-hidden="true" className="size-3 rounded-full bg-world-fill" />}
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Show calls" className="flex flex-wrap gap-2">
      {chip("All")}
      {niches.map((niche) => (
        <Fragment key={niche}>{chip(cast[niche].niche, niche)}</Fragment>
      ))}
    </div>
  );
}

/** What to say when a niche has no calls yet, and where to go next. */
function EmptyNiche({ niche }: { niche?: CharacterId }) {
  if (niche === "sterling")
    return (
      <section className="flex flex-col items-start gap-4">
        <h2 className="font-display text-2xl font-semibold">No interviews yet</h2>
        <p>Sterling runs mock job interviews for the job you’re after, then tells you what to say better.</p>
      </section>
    );
  if (niche === "miso")
    return (
      <section className="flex flex-col items-start gap-4">
        <h2 className="font-display text-2xl font-semibold">No travel scenes yet</h2>
        <p>Miso plays the waiter or the hotel desk. Get what you came for, then see what to say better.</p>
      </section>
    );
  if (niche === "pip")
    return (
      <section className="flex flex-col items-start gap-4">
        <h2 className="font-display text-2xl font-semibold">No everyday chats yet</h2>
        <p>Tell Pip about your day. Your finished call and useful phrases will appear here.</p>
      </section>
    );
  return (
    <section className="flex flex-col items-start gap-4">
      <h2 className="font-display text-2xl font-semibold">Your next conversation starts here</h2>
      <p>Talk to Pip about your day. Your finished call and useful phrases will appear here.</p>
    </section>
  );
}

/** The way to a saved account, or, back from Google with one that already exists, the choice to open that one. */
function AccountCard({ guest }: { guest: boolean }) {
  const existing = useSearchParams().get("auth") === "existing";
  return guest && existing ? (
    <ExistingAccount open={openExistingAccount} save={continueWithGoogle} />
  ) : (
    <GoogleAccount guest={guest} action={continueWithGoogle} />
  );
}

export function PracticeView() {
  const { state, reload, more, moreState, character, show } = usePractice();
  const next = cast[character ?? "pip"];
  const filter = <NicheFilter shown={character} onShow={show} />;
  if (state.kind === "loading")
    return (
      <>
        {filter}
        <p role="status" aria-busy="true" className="jelly-surface p-6 jelly-card jelly-panel">
          Opening your practice…
        </p>
      </>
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
        <Suspense fallback={null}>
          <AccountCard guest={history.account === "guest"} />
        </Suspense>
      )}
      {filter}
      {history.entries.length ? (
        <section aria-labelledby="past-calls" className="flex flex-col gap-4">
          <h2 id="past-calls" className="font-display text-2xl font-semibold">
            Previous calls
          </h2>
          <ol aria-labelledby="past-calls" className="flex flex-col gap-4">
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
        <EmptyNiche niche={character} />
      )}
      <Link data-world={next.id} href={`/talk/${next.id}`} className={buttonClass({ size: "lg" })}>
        {next.id === "pip" ? "Talk to Pip" : `Practise with ${next.name}`}
      </Link>
    </>
  );
}
