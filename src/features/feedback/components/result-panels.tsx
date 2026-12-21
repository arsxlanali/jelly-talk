import type { ReactNode } from "react";
import type { Filler, SharedFeedback } from "../schema";

const card = "jelly-surface flex flex-col gap-2 p-5 jelly-card jelly-panel";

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

const reportParts = [
  { key: "fluency", title: "Fluency" },
  { key: "grammar", title: "Grammar" },
  { key: "vocabulary", title: "Vocabulary" },
  { key: "nextTime", title: "Next time" },
] as const;

/**
 * The full report. Locked (no report: a free visitor), it shows what it holds with its text left out, and the way to
 * Plus; the report itself never reached the browser.
 */
function Report({ report, unlock }: { report: SharedFeedback["report"]; unlock: ReactNode }) {
  return (
    <section aria-labelledby="report-title" className={`${card} gap-4`}>
      <h2 id="report-title" className="font-display text-2xl font-semibold">
        Your full report
      </h2>
      <dl className="flex flex-col gap-3">
        {reportParts.map(({ key, title }) => (
          <div key={key} className="flex flex-col gap-1">
            <dt className="font-semibold">{title}</dt>
            {report ? (
              <dd>{report[key]}</dd>
            ) : (
              <dd className="flex flex-col gap-1.5 pt-1">
                <span className="sr-only">Part of Plus</span>
                <span aria-hidden className="h-2.5 w-full rounded-full bg-world-soft" />
                <span aria-hidden className="h-2.5 w-2/3 rounded-full bg-world-soft" />
              </dd>
            )}
          </div>
        ))}
      </dl>
      {!report && (
        <div className="flex flex-col items-start gap-3 pt-2">
          <p>How you came across, and the one thing to practise in your next call. Part of Plus.</p>
          {unlock}
        </div>
      )}
    </section>
  );
}

type ReadyProps = { name: string; feedback: SharedFeedback; unlock: ReactNode; practice?: ReactNode };

/** The moment of value: what to say better, in their own sentences. */
export function ResultReady({ name, feedback, unlock, practice }: ReadyProps) {
  const count = feedback.fixes.length;
  return (
    <article aria-labelledby="result-title" className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1
          id="result-title"
          className="font-display text-5xl leading-none font-semibold text-balance md:text-6xl"
        >
          {count === 1 ? "1 thing to say better" : `${count} things to say better`}
        </h1>
        <p className="text-lg text-world-muted">From your call with {name}. Say each one out loud once.</p>
      </header>
      <ol aria-label="Your fixes" className="flex flex-col gap-4">
        {feedback.fixes.map((fix) => (
          <Fix key={fix.said} {...fix} />
        ))}
      </ol>
      {practice}
      {feedback.bestSentence && (
        <figure className={card}>
          <figcaption className="font-display text-lg font-semibold">Your best line</figcaption>
          <blockquote className="text-xl">“{feedback.bestSentence}”</blockquote>
        </figure>
      )}
      <p className="text-lg">{fillerSentence(feedback.fillers)}</p>
      <Report report={feedback.report} unlock={unlock} />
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
