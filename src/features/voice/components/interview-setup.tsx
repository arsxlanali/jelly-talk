"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Offer } from "@/components/ui/offer";
import { PLUS_CALL_SECONDS } from "@/features/billing/plans";
import {
  INTERVIEW_STEPS,
  interviewLevels,
  interviewRequestSchema,
  interviewSchema,
  JOB_AD_MAX_CHARS,
  ROLE_MAX_CHARS,
  roleSuggestions,
  type Interview,
  type InterviewRequest,
} from "@/features/characters/interview";
import type { CallFailure } from "../hooks/use-live-call";
import { failureCopy } from "./call-panels";
import { BackIcon, ChevronIcon, CloseIcon } from "@/components/ui/icons";

/** The last interview set up in this browser, so practising for the same job again is one tap. */
const SAVED_KEY = "jelly-talk:interview";
/** Same-tab writes don't fire "storage", so saving announces itself to the cards that show it. */
const SAVED_EVENT = "jelly-talk:interview-saved";

const subscribe = (onChange: () => void) => {
  window.addEventListener(SAVED_EVENT, onChange);
  return () => window.removeEventListener(SAVED_EVENT, onChange);
};

function saveInterview(interview: InterviewRequest) {
  localStorage.setItem(SAVED_KEY, JSON.stringify(interview));
  window.dispatchEvent(new Event(SAVED_EVENT));
}

/** The saved setup, read after hydration (the server has no localStorage), or undefined. */
function useSavedInterview(): InterviewRequest | undefined {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(SAVED_KEY),
    () => null,
  );
  try {
    const parsed = interviewRequestSchema.safeParse(JSON.parse(raw ?? "null"));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

const levelLabel = (interview: Interview) =>
  interviewLevels.find((level) => level.id === interview.level)?.label ?? "";

type StartProps = {
  /** What is left of the member's minutes, and what this call takes. Absent until known. */
  minutesLine?: string;
  failure?: CallFailure;
  connecting: boolean;
  onStart: (interview: InterviewRequest) => void;
  /** Opens the setup on the stage: Sterling steps aside and the questions come in. */
  onSetUp: () => void;
};

/**
 * Sterling under the stage, like every friend: a card, one button and the small print. The first time, the button
 * opens the setup (which job, how senior); after that the card remembers them, so the next interview is one tap and
 * "Change" opens the setup again.
 */
export function InterviewStart({ minutesLine, failure, connecting, onStart, onSetUp }: StartProps) {
  const saved = useSavedInterview();
  return (
    <Offer
      card={
        <>
          {failure && (
            <p role="alert" className="mb-2">
              {failureCopy[failure]}
            </p>
          )}
          {saved ? (
            <p>
              Rehearsing for <span className="font-semibold">{saved.role}</span>,{" "}
              {levelLabel(saved).toLowerCase()}
              {saved.jobAd ? ", with the job ad" : ""}.{" "}
              <button
                type="button"
                onClick={onSetUp}
                className="font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
              >
                Change
              </button>
            </p>
          ) : (
            <p>
              Your next interview, rehearsed until it feels easy.{" "}
              <span className="text-world-muted">Tell me the job; I’ll ask what they’ll ask.</span>
            </p>
          )}
        </>
      }
      action={
        <Button size="lg" disabled={connecting} onClick={saved ? () => onStart(saved) : onSetUp}>
          {connecting ? "Calling Sterling…" : failure ? "Try again" : "Start interview"}
        </Button>
      }
      note={
        <>
          {/* Its own line, as under Pip: it is the part that changes. */}
          {minutesLine && <span className="block">{minutesLine}</span>}
          {!minutesLine && `${INTERVIEW_STEPS} questions, up to ${PLUS_CALL_SECONDS / 60} minutes. `}
          Your browser will ask for the microphone.
        </>
      }
    />
  );
}

type Step =
  { at: "job" } | { at: "other" } | { at: "level"; role: string } | { at: "ad"; interview: Interview };

/**
 * The setup, on the stage beside Sterling, one question per step: the job (or a typed one), the level, then the job
 * ad if they have it. Starting saves the setup. Escape or the close button goes back to the select.
 */
export function InterviewSetup({
  onDone,
  onClose,
}: {
  onDone: (interview: InterviewRequest) => void;
  onClose: () => void;
}) {
  const [{ step, back }, setView] = useState<{ step: Step; back: boolean }>({
    step: { at: "job" },
    back: false,
  });
  const done = (interview: InterviewRequest) => {
    saveInterview(interview);
    onDone(interview);
  };
  return (
    <section
      aria-labelledby="interview-step-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="jelly-surface flex w-full max-w-md slide-in-left flex-col gap-5 px-5 pt-5 pb-6 jelly-card jelly-panel"
    >
      {/* Keyed by the step, so each one slides in: from the right going forward, from the left going back. */}
      <div key={step.at} className={`flex flex-col gap-5 ${back ? "step-back" : "step-forward"}`}>
        <StepView
          step={step}
          go={(next) => setView({ step: next, back: false })}
          goBack={(to) => setView({ step: to, back: true })}
          done={done}
          onClose={onClose}
        />
      </div>
    </section>
  );
}

type StepViewProps = {
  step: Step;
  go: (next: Step) => void;
  goBack: (to: Step) => void;
  done: (interview: InterviewRequest) => void;
  onClose: () => void;
};

function StepView({ step, go, goBack, done, onClose }: StepViewProps) {
  const toJob = () => goBack({ at: "job" });
  switch (step.at) {
    case "job":
      return (
        <JobStep
          onPick={(role) => go({ at: "level", role })}
          onOther={() => go({ at: "other" })}
          onClose={onClose}
        />
      );
    case "other":
      return <OtherJobStep onBack={toJob} onNext={(role) => go({ at: "level", role })} onClose={onClose} />;
    case "level":
      return (
        <LevelStep
          role={step.role}
          onBack={toJob}
          onDone={(interview) => go({ at: "ad", interview })}
          onClose={onClose}
        />
      );
    case "ad":
      return (
        <JobAdStep
          interview={step.interview}
          onBack={() => goBack({ at: "level", role: step.interview.role })}
          onDone={done}
          onClose={onClose}
        />
      );
  }
}

type HeaderProps = {
  step: 1 | 2 | 3;
  title: string;
  detail?: string;
  onBack?: () => void;
  onClose: () => void;
};

function StepHeader({ step, title, detail, onBack, onClose }: HeaderProps) {
  return (
    <header className="flex items-start gap-2">
      {onBack && (
        <Button kind="quiet" size="icon" aria-label="Back" onClick={onBack}>
          <BackIcon />
        </Button>
      )}
      <div className="flex-1">
        <p className="text-sm text-world-muted">Step {step} of 3</p>
        <h2 id="interview-step-title" className="font-display text-2xl font-semibold text-balance">
          {title}
        </h2>
        {detail && <p className="text-world-muted">{detail}</p>}
      </div>
      <Button kind="quiet" size="icon" aria-label="Close" onClick={onClose}>
        <CloseIcon />
      </Button>
    </header>
  );
}

/** Long enough to see the row fill and its chevron step forward, short enough not to feel like waiting. */
const CHOSEN_MS = 220;

/**
 * A list where tapping a row marks it chosen, then acts a beat later, so the answer visibly lands before the next
 * step replaces it. Only the first tap counts.
 */
function useChoice() {
  const [chosen, setChosen] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const choose = (key: string, then: () => void) => {
    if (chosen !== undefined) return;
    setChosen(key);
    timer.current = setTimeout(then, CHOSEN_MS);
  };
  return { chosen, choose };
}

const rowClass =
  "group choice flex min-h-14 w-full items-center justify-between gap-3 rounded-sm border-2 border-world-soft bg-world-tint px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-focus";

type RowProps = { chosen: boolean; onClick: () => void; title: string; hint?: string };

function Row({ chosen, onClick, title, hint }: RowProps) {
  return (
    <li>
      <button type="button" onClick={onClick} data-chosen={chosen || undefined} className={rowClass}>
        <span className="flex flex-col">
          <span className="text-lg font-semibold">{title}</span>
          {hint && <span className="text-sm text-world-muted group-data-chosen:text-world-card">{hint}</span>}
        </span>
        <ChevronIcon />
      </button>
    </li>
  );
}

function JobStep({
  onPick,
  onOther,
  onClose,
}: {
  onPick: (role: string) => void;
  onOther: () => void;
  onClose: () => void;
}) {
  const { chosen, choose } = useChoice();
  return (
    <>
      <StepHeader step={1} title="Which job is the interview for?" onClose={onClose} />
      <ul className="flex flex-col gap-2">
        {roleSuggestions.map((role) => (
          <Row
            key={role}
            title={role}
            chosen={chosen === role}
            onClick={() => choose(role, () => onPick(role))}
          />
        ))}
        <Row
          title="Something else"
          hint="Type your job title"
          chosen={chosen === "other"}
          onClick={() => choose("other", onOther)}
        />
      </ul>
    </>
  );
}

function OtherJobStep({
  onBack,
  onNext,
  onClose,
}: {
  onBack: () => void;
  onNext: (role: string) => void;
  onClose: () => void;
}) {
  const [role, setRole] = useState("");
  const parsed = interviewSchema.shape.role.safeParse(role);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed.success) onNext(parsed.data);
      }}
    >
      <StepHeader step={1} title="What’s the job called?" onBack={onBack} onClose={onClose} />
      <label className="flex flex-col gap-2">
        <span className="sr-only">Job title</span>
        <input
          // Chosen just now: typing the job is the only thing to do on this step.
          autoFocus
          value={role}
          onChange={(event) => setRole(event.target.value)}
          maxLength={ROLE_MAX_CHARS}
          autoComplete="organization-title"
          placeholder="e.g. Pharmacist"
          className="rounded-sm border-2 border-world-soft bg-white px-3 py-3 text-lg placeholder:text-world-muted focus-visible:border-world-ink focus-visible:outline-2 focus-visible:outline-focus"
        />
      </label>
      <Button size="lg" type="submit" disabled={!parsed.success}>
        Next
      </Button>
    </form>
  );
}

function LevelStep({
  role,
  onBack,
  onDone,
  onClose,
}: {
  role: string;
  onBack: () => void;
  onDone: (interview: Interview) => void;
  onClose: () => void;
}) {
  const { chosen, choose } = useChoice();
  return (
    <>
      <StepHeader step={2} title="How senior is the job?" detail={role} onBack={onBack} onClose={onClose} />
      <ul className="flex flex-col gap-2">
        {interviewLevels.map((level) => (
          <Row
            key={level.id}
            title={level.label}
            hint={level.hint}
            chosen={chosen === level.id}
            onClick={() => choose(level.id, () => onDone({ role, level: level.id }))}
          />
        ))}
      </ul>
    </>
  );
}

/** Optional: the job ad, pasted. The server boils it down to a brief, so Sterling asks about this exact job. */
function JobAdStep({
  interview,
  onBack,
  onDone,
  onClose,
}: {
  interview: Interview;
  onBack: () => void;
  onDone: (interview: InterviewRequest) => void;
  onClose: () => void;
}) {
  const [jobAd, setJobAd] = useState("");
  const pasted = jobAd.trim();
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onDone(pasted ? { ...interview, jobAd: pasted } : interview);
      }}
    >
      <StepHeader
        step={3}
        title="Got the job ad?"
        detail="Paste it and Sterling asks about this exact job. Optional."
        onBack={onBack}
        onClose={onClose}
      />
      <label className="flex flex-col gap-2">
        <span className="sr-only">The job ad</span>
        <textarea
          value={jobAd}
          onChange={(event) => setJobAd(event.target.value)}
          maxLength={JOB_AD_MAX_CHARS}
          rows={6}
          placeholder="Paste the ad: the company, what they’re looking for, the duties…"
          className="resize-none rounded-sm border-2 border-world-soft bg-white px-3 py-2 text-base placeholder:text-world-muted focus-visible:border-world-ink focus-visible:outline-2 focus-visible:outline-focus"
        />
      </label>
      <Button size="lg" type="submit">
        {pasted ? "Start interview" : "Start without it"}
      </Button>
    </form>
  );
}
