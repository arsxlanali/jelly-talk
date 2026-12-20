"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Offer } from "@/components/ui/offer";
import { usePlan } from "@/features/billing/hooks/use-plan";
import { TRIAL_DAYS } from "@/features/billing/plans";
import {
  cast,
  castIds,
  characterIdSchema,
  lockedIds,
  type CastId,
  type CharacterId,
} from "@/features/characters/cast";
import { INTERVIEW_STEPS, questionReached } from "@/features/characters/interview";
import type { Mood } from "@/features/jelly/brain/expressions";
import { moodFromLine } from "@/features/jelly/brain/mood-from-line";
import { JellyStage, LockGlyph } from "@/features/jelly/components/jelly-stage";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";
import type { Beat } from "@/features/jelly/stage/director";
import { CallBubble, useCallMoment } from "@/features/voice/components/call-bubble";
import { CallDock } from "@/features/voice/components/call-dock";
import {
  CallEnded,
  DailyCapOffer,
  MicPrimer,
  TranscriptPanel,
} from "@/features/voice/components/call-panels";
import { SoundIcon, SoundOffIcon } from "@/features/voice/components/icons";
import { InterviewSetup, InterviewStart } from "@/features/voice/components/interview-setup";
import { useFinishCall } from "@/features/feedback/hooks/use-finish-call";
import { useLiveCall, type LiveCall } from "@/features/voice/hooks/use-live-call";

/** A mood read from the character's words fades back to neutral after this long. */
const MOOD_SECONDS = 4;
/** How long the character mopes when the time runs out mid-conversation. */
const TIMEOUT_SAD_SECONDS = 5;

/** The mood of the character's latest line, held briefly so the face reacts to what it just said. */
function useSpokenMood(lines: LiveCall["lines"]): Mood {
  const latest = lines.at(-1);
  const line = latest?.speaker === "character" ? latest.text : "";
  const spoken = moodFromLine(line);
  // The line whose mood has worn off; a new or longer line brings the mood back.
  const [fadedLine, setFadedLine] = useState<string>();

  useEffect(() => {
    if (!spoken) return;
    const timer = setTimeout(() => setFadedLine(line), MOOD_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [line, spoken]);

  return spoken && fadedLine !== line ? spoken : "neutral";
}

/** True for a few seconds after a call ran out of time: the character is sad it's over, then gets on with it. */
function useTimeoutSadness({ status, clock }: LiveCall): boolean {
  // The last clock of a call that ran out; a new call brings a new clock, so the sadness can come back.
  const ranOut = status === "ended" && clock?.left === 0 ? clock : undefined;
  const [faded, setFaded] = useState<object>();

  useEffect(() => {
    if (!ranOut) return;
    const timer = setTimeout(() => setFaded(ranOut), TIMEOUT_SAD_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [ranOut]);

  return ranOut !== undefined && faded !== ranOut;
}

type Panels = { captions: boolean; transcript: boolean };

/** C, M, T and Escape while a call is live; ignored with modifier keys so browser shortcuts keep working. */
function useCallShortcuts(call: LiveCall, live: boolean, setPanels: (update: (p: Panels) => Panels) => void) {
  const { muted, setMuted, end } = call;
  useEffect(() => {
    if (!live) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "c") setPanels((p) => ({ ...p, captions: !p.captions }));
      else if (key === "t") setPanels((p) => ({ ...p, transcript: !p.transcript }));
      else if (key === "m") setMuted(!muted);
      else if (key === "escape") end();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, muted, setMuted, end, setPanels]);
}

/**
 * The scene for whoever is picked: the whole cast in a character select on the picked one's wall. High on the
 * screen, so the name, the arrows and the call button fit under it.
 */
const pickedBeat = (id: CastId): Beat => ({
  id: `talk-${id}`,
  cast: castIds,
  world: id,
  word: cast[id].word,
  wide: { x: 0, y: 0.36, size: 0.32 },
  narrow: { x: 0, y: 0.33, size: 0.23 },
});

/**
 * A call is just the two of you, at the caller's place: the friends, the podiums and the giant word leave, the
 * caller's jelly furniture pops in, and the caller stands alone in the middle, bigger, with its speech bubble
 * hanging under it (DESIGN.md §4).
 */
const callBeat = (id: CharacterId): Beat => ({
  id: `call-${id}`,
  cast: [id],
  world: id,
  word: "",
  room: id,
  wide: { x: 0, y: 0.4, size: 0.4 },
  narrow: { x: 0, y: 0.46, size: 0.3 },
});

/**
 * Setting up a call that needs answers first (Sterling's interview): the caller on its own wall, in its room (its
 * jelly furniture pops in) with its giant word behind, stepped aside to the right on wide screens and up to the top
 * on a phone, so the setup panel can come in beside it.
 */
const setupBeat = (id: CharacterId): Beat => ({
  id: `setup-${id}`,
  cast: [id],
  world: id,
  word: cast[id].word,
  room: id,
  wide: { x: 0.62, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.6, size: 0.2 },
});

/** The scene for the moment: the call, the setup before it, or the character select. */
function stageBeat(at: { busy: boolean; settingUp: boolean; caller: CharacterId; picked: CastId }): Beat {
  if (at.busy) return callBeat(at.caller);
  return at.settingUp ? setupBeat(at.caller) : pickedBeat(at.picked);
}

/**
 * Who is picked, starting from the address; picking another rewrites the address (no navigation), so a shared link
 * opens on the same friend.
 */
function usePicked(initial: CastId) {
  const [picked, setPicked] = useState(initial);
  /** Has the visitor picked anyone yet? Until then the screen says that tapping a friend picks it. */
  const [explored, setExplored] = useState(false);
  const pick = useCallback((id: CastId) => {
    setPicked(id);
    setExplored(true);
    window.history.replaceState(null, "", `/talk/${id}`);
  }, []);
  const step = useCallback(
    (by: number) => {
      const at = castIds.indexOf(picked);
      const next = castIds[(at + by + castIds.length) % castIds.length];
      if (next) pick(next);
    },
    [picked, pick],
  );
  return { picked, pick, step, explored };
}

/** The left and right arrow keys flip through the cast, like a game's character select (not during a call). */
function useArrowKeys(step: (by: number) => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft") step(-1);
      else if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, enabled]);
}

/** Nobody locked: a Plus visitor. One array, so the stage sees the same value every render. */
const noneLocked: readonly CastId[] = [];

/**
 * The talk screen is a character select: the whole cast on the picked friend's wall, the picked one big in the
 * middle with drops orbiting it. Pip can be called; a Plus friend shows what Plus gives. In a call the others leave:
 * the caller alone with its speech bubble, whose turn it is, and the controls in the thumb zone.
 */
export function TalkStage({ initial }: { initial: CastId }) {
  const { picked, pick, step, explored } = usePicked(initial);
  /** Sterling's setup is open on the stage (before his interview starts). */
  const [settingUp, setSettingUp] = useState(false);
  const plus = usePlan().plan === "plus";
  const callable = characterIdSchema.safeParse(picked);
  const caller: CharacterId = callable.success ? callable.data : "pip";
  const call = useLiveCall(caller);
  const finish = useFinishCall(call, caller);
  const spokenMood = useSpokenMood(call.lines);
  const mood: Mood = useTimeoutSadness(call) ? "sad" : spokenMood;
  const [panels, setPanels] = useState<Panels>({ captions: true, transcript: false });
  const live = call.status === "live";
  const busy = live || call.status === "starting";
  const transcriptOpen = panels.transcript && live;
  useCallShortcuts(call, live, setPanels);
  /** In a call or its setup the select holds still: no picking, no arrow keys. */
  const held = busy || settingUp;
  useArrowKeys(step, !held);
  const touch = useTouchAnswers({ character: caller, inCall: live, sendNote: call.sendNote });
  const { name } = cast[picked];

  return (
    // On desktop the open transcript takes the right edge.
    <div
      data-world={picked}
      className={`flex min-h-dvh flex-col bg-world-wall text-world-ink transition-colors duration-slow ${transcriptOpen ? "lg:pr-104" : ""}`}
    >
      <JellyStage
        beat={stageBeat({ busy, settingUp, caller, picked })}
        spotlight={picked}
        locked={plus ? noneLocked : lockedIds}
        onSelect={held ? undefined : pick}
        voice={{
          mood,
          inCall: live,
          voiceLevel: call.voiceLevel,
          voiceTone: call.voiceTone,
          userLevel: call.micLevel,
        }}
        pokeButton
        aroundStar={
          <>
            {live && panels.captions && <CallBubble call={call} userLine={latestUserLine(call)} />}
            <SpeechBubble bubble={touch.bubble} />
          </>
        }
        onReaction={(reaction, who) => {
          if (who === caller) touch.onReaction(reaction);
        }}
      />
      <CallStatus status={call.status} name={name} />
      {busy ? (
        <>
          <CallHeader name={name} clock={call.clock} progress={interviewProgress(caller, call.lines)} />
          <CallControls call={call} name={name} panels={panels} setPanels={setPanels} />
        </>
      ) : (
        <>
          <TalkNav name={name} soundOn={touch.soundOn} onSound={touch.toggleSound} />
          <BeforeCall
            select={{ picked, onStep: step, hint: !explored, plus }}
            friend={{ picked, plus, call, finish }}
            setup={{ open: settingUp, set: setSettingUp }}
          />
        </>
      )}
      <TranscriptPanel lines={call.lines} name={name} open={transcriptOpen} />
    </div>
  );
}

/** What the call is doing, for screen readers. */
function CallStatus({ status, name }: { status: LiveCall["status"]; name: string }) {
  const text = status === "starting" ? `Calling ${name}…` : status === "live" ? `On a call with ${name}` : "";
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}

/** What the user is saying now: the last line, if it is theirs (the character has not answered it yet). */
function latestUserLine({ lines }: LiveCall): string | undefined {
  const latest = lines.at(-1);
  return latest?.speaker === "user" ? latest.text : undefined;
}

type ControlsProps = {
  call: LiveCall;
  name: string;
  panels: Panels;
  setPanels: (update: (p: Panels) => Panels) => void;
};

/** The call's controls in the thumb zone, with whose turn it is on the mic. */
function CallControls({ call, name, panels, setPanels }: ControlsProps) {
  const { turn } = useCallMoment(call);
  return (
    <div className="sticky bottom-0 z-10 mt-auto flex justify-center px-4 pb-6">
      <CallDock
        name={name}
        turn={turn}
        muted={call.muted}
        captions={panels.captions}
        transcriptOpen={panels.transcript}
        onMute={call.setMuted}
        onCaptions={(captions) => setPanels((p) => ({ ...p, captions }))}
        onTranscript={(transcript) => setPanels((p) => ({ ...p, transcript }))}
        onEnd={call.end}
      />
    </div>
  );
}

type NavProps = { name: string; soundOn: boolean; onSound: () => void };

/** The same pale jelly pill as the landing's nav: home, and whether pokes answer out loud. */
function TalkNav({ name, soundOn, onSound }: NavProps) {
  return (
    <nav aria-label="Page" className="relative z-30 flex justify-center px-4 pt-4">
      <div className="jelly-surface flex items-center gap-1 py-1 pr-1 pl-5 jelly-card">
        <Link href="/" className="mr-3 font-display text-xl font-semibold">
          Jelly Talk
        </Link>
        <Button
          kind="quiet"
          size="icon"
          aria-label={`${name}'s voice when you poke`}
          aria-pressed={soundOn}
          onClick={onSound}
        >
          {soundOn ? <SoundIcon /> : <SoundOffIcon />}
        </Button>
      </div>
    </nav>
  );
}

/** "Question 2 of 5" under Sterling's clock, once he has asked the first one; nothing for anyone else. */
function interviewProgress(caller: CharacterId, lines: LiveCall["lines"]): string | undefined {
  if (caller !== "sterling") return undefined;
  const reached = questionReached(
    lines.filter((line) => line.speaker === "character").map((line) => line.text),
  );
  return reached > 0 ? `Question ${reached} of ${INTERVIEW_STEPS}` : undefined;
}

/** In the last half minute the clock turns the world's rim colour, so the end is never a surprise. */
const LAST_SECONDS = 30;

/**
 * In a call the top of the screen says who you are talking to and for how long, as a phone call does: the name, and
 * "Calling…" or the time left under it.
 */
type HeaderProps = { name: string; clock: LiveCall["clock"]; progress: string | undefined };

function CallHeader({ name, clock, progress }: HeaderProps) {
  const last = clock !== undefined && clock.left <= LAST_SECONDS;
  return (
    <header className="relative z-30 flex flex-col items-center pt-4 text-center">
      <p className="font-display text-3xl font-semibold">{name}</p>
      <p
        className={`font-semibold tabular-nums transition-colors duration-slow ${last ? "text-world-rim" : "text-world-muted"}`}
      >
        {clock ? (
          <>
            <span className="sr-only">Time left: </span>
            {Math.floor(clock.left / 60)}:{String(clock.left % 60).padStart(2, "0")}
          </>
        ) : (
          "Calling…"
        )}
      </p>
      {progress && (
        <p aria-live="polite" className="mt-1 text-sm font-semibold text-world-muted">
          {progress}
        </p>
      )}
    </header>
  );
}

type BeforeCallProps = {
  select: PickerProps;
  friend: Omit<FriendProps, "onSetUp">;
  setup: { open: boolean; set: (open: boolean) => void };
};

/** Outside a call: the select with the picked friend's offer, or the caller's setup beside it once opened. */
function BeforeCall({ select, friend, setup }: BeforeCallProps) {
  if (setup.open)
    return (
      <SetupBody>
        <InterviewSetup
          onClose={() => setup.set(false)}
          onDone={(interview) => {
            setup.set(false);
            void friend.call.start(interview);
          }}
        />
      </SetupBody>
    );
  return (
    <SelectBody {...select}>
      <FriendBody {...friend} onSetUp={() => setup.set(true)} />
    </SelectBody>
  );
}

/** The setup's place: left of the caller on wide screens, under it on a phone, where the thumb is. */
function SetupBody({ children }: { children: ReactNode }) {
  return (
    <section className="relative z-10 mt-auto flex px-4 pb-6 md:my-auto md:px-16 md:pb-0">{children}</section>
  );
}

/** Under the select: the name plate, then the friend's offer. A fixed height, so the plate never moves. */
function SelectBody({ children, ...picker }: PickerProps & { children: ReactNode }) {
  return (
    <section className="relative z-10 mt-auto flex min-h-96 flex-col items-center gap-5 px-6 pb-8 md:min-h-80">
      <Picker {...picker} />
      {children}
    </section>
  );
}

type PickerProps = { picked: CastId; onStep: (by: number) => void; hint: boolean; plus: boolean };

/**
 * The picked friend's name plate between two arrows: who it is, what it practises, and a padlock if it comes with
 * Plus. Until the first pick it also says that tapping a friend picks it.
 */
function Picker({ picked, onStep, hint, plus }: PickerProps) {
  const { name, mode, tier } = cast[picked];
  const locked = tier === "plus" && !plus;
  return (
    <div className="flex w-full max-w-md items-center justify-between gap-3">
      <Button kind="quiet" size="icon" aria-label="Previous character" onClick={() => onStep(-1)}>
        <Arrow towards="left" />
      </Button>
      <div className="flex flex-col items-center text-center" aria-live="polite">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-4xl font-semibold md:text-5xl">{name}</h1>
          {locked && (
            <span className="grid size-8 place-items-center rounded-full bg-world-ink text-world-card">
              <LockGlyph />
              <span className="sr-only">Locked: comes with Plus</span>
            </span>
          )}
        </div>
        <p className="md:text-lg">
          {mode} · <span className="font-semibold">{tier === "free" ? "Free" : "Plus"}</span>
        </p>
        {/* Keeps its space once it has gone, so the plate never shifts. */}
        <p
          aria-hidden={!hint}
          className={`mt-1 text-sm font-semibold text-world-muted transition-opacity duration-slow ${hint ? "" : "opacity-0"}`}
        >
          Tap a friend to meet them
        </p>
      </div>
      <Button kind="quiet" size="icon" aria-label="Next character" onClick={() => onStep(1)}>
        <Arrow towards="right" />
      </Button>
    </div>
  );
}

function Arrow({ towards }: { towards: "left" | "right" }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path
        d={towards === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A locked friend, in the same layout as Pip's call: its plea to be let out, the way to Plus and the trial. */
function UnlockOffer({ id }: { id: CastId }) {
  const { name, invite } = cast[id];
  return (
    <Offer
      card={
        <p>
          {invite.line} <span className="text-world-muted">{invite.aside}</span>
        </p>
      }
      action={
        <Link href={`/plus?from=locked&friend=${id}`} className={buttonClass({ size: "lg" })}>
          <LockGlyph className="size-5" />
          Unlock {name}
        </Link>
      }
      note={`Free for ${TRIAL_DAYS} days with Plus. Cancel anytime.`}
    />
  );
}

/** A Plus friend who can't take calls yet: honest about it, and back to someone who can. */
function ComingSoon({ id }: { id: CastId }) {
  return (
    <Offer
      card={
        <p>
          {cast[id].name} is still learning their lines.{" "}
          <span className="text-world-muted">They’ll be ready for calls very soon.</span>
        </p>
      }
      action={
        <Link href="/talk/pip" className={buttonClass({ size: "lg" })}>
          Talk to Pip
        </Link>
      }
    />
  );
}

type FriendProps = Omit<BodyProps, "caller"> & { picked: CastId };

/** Under the picked friend: their call if they take calls, otherwise the way to Plus, or a note that they're coming. */
function FriendBody({ picked, plus, call, finish, onSetUp }: FriendProps) {
  if (cast[picked].tier === "plus" && !plus) return <UnlockOffer id={picked} />;
  const callable = characterIdSchema.safeParse(picked);
  if (callable.success)
    return <CallBody call={call} caller={callable.data} finish={finish} plus={plus} onSetUp={onSetUp} />;
  return <ComingSoon id={picked} />;
}

/** Failures before the call started belong with the start button; the rest end a call. */
const isStartFailure = (failure: LiveCall["failure"]) =>
  failure !== undefined && failure !== "lost" && failure !== "expired";

type BodyProps = {
  call: LiveCall;
  caller: CharacterId;
  finish: ReturnType<typeof useFinishCall>;
  plus: boolean;
  /** Opens a setup on the stage before a call that needs one (Sterling's interview). */
  onSetUp: () => void;
};

/** What sits under the character outside a call: the ask before it, the handoff to the result screen after it. */
function CallBody({ call, caller, finish, plus, onSetUp }: BodyProps) {
  const { name, invite } = cast[caller];
  const start = () => void call.start();
  if (call.failure === "cap_reached" || call.failure === "ip_limited")
    return <DailyCapOffer name={name} failure={call.failure} plus={plus} />;
  if (call.status === "ended" || (call.status === "failed" && !isStartFailure(call.failure)))
    return (
      <CallEnded
        name={name}
        failure={call.failure}
        sending={call.sessionId ? (finish.state === "failed" ? "failed" : "writing") : undefined}
        onRetrySend={finish.retry}
        onAgain={start}
      />
    );
  if (caller === "sterling")
    return (
      <InterviewStart
        failure={call.failure}
        connecting={call.status === "starting"}
        onStart={(interview) => void call.start(interview)}
        onSetUp={onSetUp}
      />
    );
  return (
    <MicPrimer
      name={name}
      invite={invite}
      failure={call.failure}
      connecting={call.status === "starting"}
      onStart={start}
    />
  );
}
