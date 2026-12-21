import type { ReactNode } from "react";
import type { Filler, SharedFeedback } from "../schema";
import { speakingRange } from "../speaking-range";

const card = "jelly-surface flex flex-col gap-2 p-5 jelly-card jelly-panel";

/** One of the short notes that share the last card. */
const part = "flex flex-col gap-2 py-5 first:pt-0 last:pb-0";

const times = (count: number) => (count === 1 ? "once" : count === 2 ? "twice" : `${count} times`);

/** "You said “um” 3 times and “you know” twice." Read like Pip saying it, not a chart. */
export function fillerSentence(fillers: readonly Filler[]): string {
  if (fillers.length === 0) return "Hardly any filler words. Smooth.";
  const parts = fillers.map(({ word, count }) => `“${word}” ${times(count)}`);
  const last = parts.pop();
  return `You said ${parts.length > 0 ? `${parts.join(", ")} and ` : ""}${last}.`;
}

/** One fix as a correction: their words struck through, the better words big and green, and why in one line. */
function Fix({ said, better, why }: SharedFeedback["fixes"][number]) {
  return (
    <li className={card}>
      <p className="text-world-muted line-through">
        <span className="sr-only">You said: </span>
        {said}
      </p>
      <p className="font-display text-2xl leading-tight font-semibold text-success md:text-3xl">
        <span className="sr-only">Better: </span>
        {better}
      </p>
      <p className="text-world-muted">{why}</p>
    </li>
  );
}

/**
 * A cautious range for how they spoke, never a level or a score: one call can't place anyone. A call saved before the
 * range existed shows nothing; a call too short or too unclear to judge says so instead of guessing.
 */
function SpeakingRange({ range }: { range: SharedFeedback["spokenRange"] }) {
  if (range === undefined) return null;
  const shown = speakingRange(range);
  return (
    <section aria-labelledby="range-title" className={part}>
      <h2 id="range-title" className="font-display text-lg font-semibold">
        Your speaking range
      </h2>
      {shown ? (
        <>
          <p className="font-display text-3xl leading-tight font-semibold">{shown.label}</p>
          <p className="text-world-muted">An estimate from one short call, not a test.</p>
          <details>
            <summary className="w-fit cursor-pointer font-semibold underline underline-offset-4">
              What this means
            </summary>
            <p className="mt-2 text-world-muted">
              The bands run from A1 (first words) to C2 (at ease on almost anything); B1 means you can keep an
              everyday conversation going. This one rests on how you spoke, like when you said:
            </p>
            <blockquote className="mt-2">“{shown.evidence}”</blockquote>
          </details>
        </>
      ) : (
        <p className="text-world-muted">
          Not enough speaking to estimate yet. Talk a little longer next time.
        </p>
      )}
    </section>
  );
}

const reportParts = [
  { key: "fluency", title: "Fluency" },
  { key: "grammar", title: "Grammar" },
  { key: "vocabulary", title: "Vocabulary" },
  { key: "nextTime", title: "Next time" },
] as const;

/**
 * The locked report: its real headings with the text left out, two by two so the way to Plus stays close to the fixes.
 * The report itself never reached the browser.
 */
function LockedReport({ unlock }: { unlock: ReactNode }) {
  return (
    <>
      <p>How you came across, and the one thing to practise in your next call.</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {reportParts.map(({ key, title }) => (
          <div key={key} className="flex flex-col gap-2">
            <dt className="font-semibold">{title}</dt>
            <dd className="flex flex-col gap-2">
              <span className="sr-only">Part of Plus</span>
              <span aria-hidden className="h-2 w-full rounded-full bg-world-soft" />
              <span aria-hidden className="h-2 w-2/3 rounded-full bg-world-soft" />
            </dd>
          </div>
        ))}
      </dl>
      {unlock}
    </>
  );
}

/** The full report, or without one (a free visitor) what it holds and the way to Plus. */
function Report({ report, unlock }: { report: SharedFeedback["report"]; unlock: ReactNode }) {
  return (
    <section aria-labelledby="report-title" className={`${card} gap-4`}>
      <h2 id="report-title" className="font-display text-2xl font-semibold">
        Your full report
      </h2>
      {report ? (
        <dl className="flex flex-col gap-3">
          {reportParts.map(({ key, title }) => (
            <div key={key} className="flex flex-col gap-1">
              <dt className="font-semibold">{title}</dt>
              <dd>{report[key]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <LockedReport unlock={unlock} />
      )}
    </section>
  );
}

type ReadyProps = { name: string; feedback: SharedFeedback; unlock: ReactNode; practice?: ReactNode };

/** The rest of what the call showed, in one card: the best line, the range and the filler words. */
function AboutTheCall({ feedback }: { feedback: SharedFeedback }) {
  return (
    <div className="jelly-surface flex flex-col divide-y-2 divide-world-soft p-5 jelly-card jelly-panel">
      {feedback.bestSentence && (
        <figure className={part}>
          <figcaption className="font-display text-lg font-semibold">Your best line</figcaption>
          <blockquote className="text-xl">“{feedback.bestSentence}”</blockquote>
        </figure>
      )}
      <SpeakingRange range={feedback.spokenRange} />
      <p className={part}>{fillerSentence(feedback.fillers)}</p>
    </div>
  );
}

function ReadyHeader({ count, name }: { count: number; name: string }) {
  return (
    <header className="flex flex-col gap-3">
      <h1
        id="result-title"
        className="font-display text-5xl leading-none font-semibold text-balance md:text-6xl"
      >
        {count === 0
          ? "Nothing to fix this time"
          : count === 1
            ? "1 thing to say better"
            : `${count} things to say better`}
      </h1>
      <p className="text-lg text-world-muted">
        {count === 0
          ? `Nothing you said to ${name} needed correcting. Here is what the call showed.`
          : `From your call with ${name}. Say each one out loud once.`}
      </p>
    </header>
  );
}

/**
 * The moment of value: what to say better, in their own sentences. The report comes straight after the fixes, while
 * they are fresh; practice and the smaller notes follow. With nothing to fix, what the call showed (their best line,
 * their range) is the news, so it comes first.
 */
export function ResultReady({ name, feedback, unlock, practice }: ReadyProps) {
  const count = feedback.fixes.length;
  if (count === 0)
    return (
      <article aria-labelledby="result-title" className="flex flex-col gap-8">
        <ReadyHeader count={count} name={name} />
        <AboutTheCall feedback={feedback} />
        <Report report={feedback.report} unlock={unlock} />
      </article>
    );
  return (
    <article aria-labelledby="result-title" className="flex flex-col gap-8">
      <ReadyHeader count={count} name={name} />
      <ol aria-label="Your fixes" className="flex flex-col gap-4">
        {feedback.fixes.map((fix) => (
          <Fix key={fix.said} {...fix} />
        ))}
      </ol>
      <Report report={feedback.report} unlock={unlock} />
      {practice}
      <AboutTheCall feedback={feedback} />
    </article>
  );
}

/** Every other state of the screen: what happened, in plain words, and the one thing to do next. */
export function ResultMessage({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <article aria-labelledby="result-title" className="flex flex-col items-start gap-6">
      <h1
        id="result-title"
        className="font-display text-5xl leading-none font-semibold text-balance md:text-6xl"
      >
        {title}
      </h1>
      <div className="flex flex-col gap-3 text-lg text-pretty">{children}</div>
      {action}
    </article>
  );
}

/** Loading or writing: the final layout's shape, with what is happening said out loud for screen readers. */
export function ResultSkeleton({ status }: { status: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-8">
      <p role="status" className="font-display text-2xl font-semibold">
        {status}
      </p>
      <div aria-hidden className="flex flex-col gap-4">
        {[0, 1, 2].map((key) => (
          <div key={key} className={`${card} gap-3`}>
            <span className="h-3 w-3/4 rounded-full bg-world-soft motion-safe:animate-pulse" />
            <span className="h-5 w-full rounded-full bg-world-soft motion-safe:animate-pulse" />
            <span className="h-3 w-1/2 rounded-full bg-world-soft motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
