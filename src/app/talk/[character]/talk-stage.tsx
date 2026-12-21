"use client";

import Link from "next/link";
import { AccountControl } from "@/features/auth/components/account-control";
import { useAccount } from "@/features/auth/components/account-provider";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { NamePlate } from "@/components/ui/name-plate";
import { Offer } from "@/components/ui/offer";
import { usePlan } from "@/features/billing/hooks/use-plan";
import { plusMinutesLine, type MinutesLeft } from "@/features/billing/minutes";
import { MISO_CALL_SECONDS, PLUS_CALL_SECONDS, TRIAL_DAYS } from "@/features/billing/plans";
import {
  cast,
  castIds,
  characterIdSchema,
  takesCalls,
  playsSoundGame,
  lockedIds,
  type CastId,
  type CharacterId,
} from "@/features/characters/cast";
import { DEFAULT_PIP_TOPIC, type PipTopic } from "@/features/characters/pip-topics";
import { INTERVIEW_STEPS, questionReached } from "@/features/characters/interview";
import type { TravelScene } from "@/features/characters/travel-scenes";
import type { Mood } from "@/features/jelly/brain/expressions";
import { moodFromLine } from "@/features/jelly/brain/mood-from-line";
import { JellyStage, PlusPadlock } from "@/features/jelly/components/jelly-stage";
import { SpeechBubble } from "@/features/jelly/components/speech-bubble";
import { useTouchAnswers } from "@/features/jelly/hooks/use-touch-answers";
import type { Beat } from "@/features/jelly/stage/director";
import { CallBubble, useCallMoment } from "@/features/voice/components/call-bubble";
import { CallDock } from "@/features/voice/components/call-dock";
import {
  CallEnded,
  DailyCapOffer,
  isCapFailure,
  MicPrimer,
  TranscriptPanel,
} from "@/features/voice/components/call-panels";
import { LockIcon, SoundIcon, SoundOffIcon } from "@/components/ui/icons";
import { InterviewSetup, InterviewStart } from "@/features/voice/components/interview-setup";
import { SceneGoal, SceneSetup, SceneStart } from "@/features/voice/components/scene-setup";
import { earProgress, EarRoundPicker, EarRoundPlay } from "@/features/ear/components/ear-round";
import { useEarRound, type EarRound } from "@/features/ear/hooks/use-ear-round";
import { useFinishCall } from "@/features/feedback/hooks/use-finish-call";
import { useLiveCall, type Caller, type LiveCall } from "@/features/voice/hooks/use-live-call";
import { useMinutesLeft } from "@/features/voice/hooks/use-minutes-left";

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
 * hanging under it (DESIGN.md §4). Bloop's Ear round takes the stage the same way.
 */
const callBeat = (id: CastId): Beat => ({
  id: `call-${id}`,
  cast: [id],
  world: id,
  word: "",
  room: id,
  wide: { x: 0, y: 0.4, size: 0.4 },
  narrow: { x: 0, y: 0.46, size: 0.3 },
});

/**
 * Setting up a call that needs answers first (Sterling's interview, Miso's scene): the caller on its own wall, in its room (its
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

type BeatAt = { busy: boolean; settingUp: boolean; playing: boolean; caller: CharacterId; picked: CastId };

/** The scene for the moment: the call, Bloop's round, the setup before a call, or the character select. */
function stageBeat(at: BeatAt): Beat {
  if (at.busy) return callBeat(at.caller);
  if (at.playing) return callBeat(at.picked);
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

/** Who is calling, for the funnel: until the account loads, a guest, as most visitors are. */
function useCaller(): Caller {
  const { status } = useAccount();
  const isAnonymous = status.kind !== "ready" || status.account.status === "guest";
  return { isAnonymous };
}

/** The caller's face in a call: what it is saying, or sad when the call ran out of time. */
function useCallMood(call: LiveCall): Mood {
  const spoken = useSpokenMood(call.lines);
  return useTimeoutSadness(call) ? "sad" : spoken;
}

/**
 * Bloop's Ear round when he is picked: his mood follows the round (the call's mood otherwise), and the select holds
 * still while it runs.
 */
type SoundGameState = { ear: EarRound; playing: boolean; mood: Mood };

function useSoundGame(picked: CastId, callMood: Mood): SoundGameState {
  const ear = useEarRound();
  const on = playsSoundGame(picked);
  return { ear, playing: on && ear.stage.step !== "picking", mood: (on ? ear.mood : undefined) ?? callMood };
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
  /** The caller's setup is open on the stage (before Sterling's interview or Miso's scene starts). */
  const [settingUp, setSettingUp] = useState(false);
  /** The scene picked for Miso: its goal stays on screen during the call. */
  const [scene, setScene] = useState<TravelScene>();
  const { plan } = usePlan();
  const plus = plan === "plus";
  const callable = characterIdSchema.safeParse(picked);
  const caller: CharacterId = callable.success ? callable.data : "pip";
  const call = useLiveCall(caller, useCaller());
  const finish = useFinishCall(call, caller);
  const game = useSoundGame(picked, useCallMood(call));
  const { mood } = game;
  const [panels, setPanels] = useState<Panels>({ captions: true, transcript: false });
  const live = call.status === "live";
  const busy = live || call.status === "starting";
  const minutes = useMinutesLeft(plan, busy);
  const transcriptOpen = panels.transcript && live;
  useCallShortcuts(call, live, setPanels);
  /** In a call or its setup the select holds still: no picking, no arrow keys. */
  const held = busy || settingUp || game.playing;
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
        beat={stageBeat({ busy, settingUp, playing: game.playing, caller, picked })}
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
          <CallHeader name={name} clock={call.clock} progress={callProgress(caller, call.lines, scene)} />
          <CallControls call={call} name={name} panels={panels} setPanels={setPanels} />
        </>
      ) : (
        <AwayFromCall
          game={game}
          nav={{ name, soundOn: touch.soundOn, onSound: touch.toggleSound }}
          select={{ picked, onStep: step, hint: !explored, plus }}
          friend={{ picked, plus, call, minutes, finish, ear: game.ear }}
          setup={{ open: settingUp, set: setSettingUp, onScene: setScene }}
        />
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
        <Link href="/" className="mr-3 font-display text-xl font-semibold whitespace-nowrap">
          Jelly Talk
        </Link>
        <AccountControl />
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

/**
 * What stays under the clock: "Question 2 of 5" once Sterling has asked the first one, the goal of Miso's scene, and
 * nothing for Pip.
 */
function callProgress(caller: CharacterId, lines: LiveCall["lines"], scene?: TravelScene): ReactNode {
  if (caller === "miso" && scene) return <SceneGoal scene={scene} />;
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
type HeaderProps = { name: string; clock: LiveCall["clock"]; progress: ReactNode };

/** A call's header: who, the time left (in the rim colour for the last seconds), and the interview's step or the scene's goal. */
function CallHeader({ name, clock, progress }: HeaderProps) {
  const last = clock !== undefined && clock.left <= LAST_SECONDS;
  return (
    <StageHeader
      name={name}
      line={
        clock ? (
          <>
            <span className="sr-only">Time left: </span>
            {Math.floor(clock.left / 60)}:{String(clock.left % 60).padStart(2, "0")}
          </>
        ) : (
          "Calling…"
        )
      }
      lineClass={last ? "tabular-nums text-world-rim" : "tabular-nums text-world-muted"}
      progress={progress}
    />
  );
}

type StageHeaderProps = { name: string; line: ReactNode; lineClass: string; progress: ReactNode };

/** Over a character who has the stage (a call, Bloop's round): its name, a line under it, and how far along. */
function StageHeader({ name, line, lineClass, progress }: StageHeaderProps) {
  return (
    <header className="relative z-30 flex flex-col items-center pt-4 text-center">
      <p className="font-display text-3xl font-semibold">{name}</p>
      <p className={`font-semibold transition-colors duration-slow ${lineClass}`}>{line}</p>
      {progress && (
        <p aria-live="polite" className="mt-1 text-sm text-world-muted">
          {progress}
        </p>
      )}
    </header>
  );
}

type AwayProps = BeforeCallProps & { game: SoundGameState; nav: NavProps };

/** Outside a call: Bloop's round when it runs (it has the stage, as a call does), else the nav and the select. */
function AwayFromCall({ game, nav, ...before }: AwayProps) {
  if (game.playing) return <SoundGame name={nav.name} round={game.ear} />;
  return (
    <>
      <TalkNav {...nav} />
      <BeforeCall {...before} />
    </>
  );
}

/** Bloop's round on its own stage: the header a call has, and the round where the call's controls sit. */
function SoundGame({ name, round }: { name: string; round: EarRound }) {
  const { line, progress } = earProgress(round);
  return (
    <>
      <StageHeader name={name} line={line} lineClass="text-world-muted" progress={progress} />
      <div className="sticky bottom-0 z-10 mt-auto flex justify-center px-4 pb-6">
        <EarRoundPlay round={round} />
      </div>
    </>
  );
}

type BeforeCallProps = {
  select: PickerProps;
  friend: Omit<FriendProps, "onSetUp">;
  setup: SetupState;
};

type SetupState = { open: boolean; set: (open: boolean) => void; onScene: (scene: TravelScene) => void };

/** Outside a call: the select with the picked friend's offer, or the caller's setup beside it once opened. */
function BeforeCall({ select, friend, setup }: BeforeCallProps) {
  if (setup.open)
    return (
      <SetupBody>
        <CallerSetup picked={friend.picked} call={friend.call} setup={setup} />
      </SetupBody>
    );
  return (
    <SelectBody {...select}>
      <FriendBody {...friend} onSetUp={() => setup.set(true)} />
    </SelectBody>
  );
}

/** The questions before a call: Miso's scenes, or Sterling's interview. The last answer starts the call. */
function CallerSetup({ picked, call, setup }: { picked: CastId; call: LiveCall; setup: SetupState }) {
  const close = () => setup.set(false);
  if (picked === "miso")
    return (
      <SceneSetup
        onClose={close}
        onDone={(scene) => {
          close();
          setup.onScene(scene);
          void call.start({ scene });
        }}
      />
    );
  return (
    <InterviewSetup
      onClose={close}
      onDone={(interview) => {
        close();
        void call.start({ interview });
      }}
    />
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
    <NamePlate
      as="h1"
      name={name}
      onStep={onStep}
      detail={
        <>
          {mode} · <span className="font-semibold">{tier === "free" ? "Free" : "Plus"}</span>
        </>
      }
      badge={locked && <PlusPadlock />}
      hint={{ text: "Tap a friend to meet them", shown: hint }}
    />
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
          <LockIcon />
          Unlock {name}
        </Link>
      }
      note={`Free for ${TRIAL_DAYS} days with Plus. Cancel anytime.`}
    />
  );
}

/** A friend who can't take calls yet, on any plan: honest about it, and back to someone who can. */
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

type FriendProps = Omit<BodyProps, "caller"> & { picked: CastId; ear: EarRound };

/** Under the picked friend: a note that they're coming, the way to Plus, or their call. */
function FriendBody({ picked, plus, call, minutes, finish, onSetUp, ear }: FriendProps) {
  if (playsSoundGame(picked)) return plus ? <EarRoundPicker round={ear} /> : <UnlockOffer id={picked} />;
  // Asked before the plan: a friend who can't take calls is never offered for sale.
  if (!takesCalls(picked)) return <ComingSoon id={picked} />;
  if (cast[picked].tier === "plus" && !plus) return <UnlockOffer id={picked} />;
  return (
    <CallBody call={call} caller={picked} minutes={minutes} finish={finish} plus={plus} onSetUp={onSetUp} />
  );
}

/** Failures before the call started belong with the start button; the rest end a call. */
const isStartFailure = (failure: LiveCall["failure"]) =>
  failure !== undefined && failure !== "lost" && failure !== "expired";

/** What is left and what this friend takes: a Miso scene is shorter than a call. */
const memberMinutesLine = (minutes: MinutesLeft, caller: CharacterId): string =>
  caller === "miso"
    ? plusMinutesLine(minutes, MISO_CALL_SECONDS, "scene")
    : plusMinutesLine(minutes, PLUS_CALL_SECONDS);

type BodyProps = {
  call: LiveCall;
  caller: CharacterId;
  /** What is left to talk, known before anyone asks for a call; undefined while loading or if it can’t be read. */
  minutes: MinutesLeft | undefined;
  finish: ReturnType<typeof useFinishCall>;
  plus: boolean;
  /** Opens a setup on the stage before a call that needs one (Sterling's interview, Miso's scene). */
  onSetUp: () => void;
};

/** What sits under the character outside a call: the ask before it, the handoff to the result screen after it. */
function CallBody({ call, caller, minutes, finish, plus, onSetUp }: BodyProps) {
  const { name } = cast[caller];
  const start = () => void call.start();
  if (isCapFailure(call.failure)) return <DailyCapOffer name={name} failure={call.failure} plus={plus} />;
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
  if (minutes?.cap) return <DailyCapOffer name={name} failure={minutes.cap} plus={plus} />;
  const minutesLine = plus && minutes ? memberMinutesLine(minutes, caller) : undefined;
  return <StartCall call={call} caller={caller} minutesLine={minutesLine} onSetUp={onSetUp} />;
}

type StartCallProps = Pick<BodyProps, "call" | "caller" | "onSetUp"> & { minutesLine: string | undefined };

/** The ask before a call: Sterling's interview, Miso's scenes, or the button and Pip's topics. */
function StartCall({ call, caller, minutesLine, onSetUp }: StartCallProps) {
  const [topic, setTopic] = useState<PipTopic>(DEFAULT_PIP_TOPIC);
  if (caller === "sterling")
    return (
      <InterviewStart
        minutesLine={minutesLine}
        failure={call.failure}
        connecting={call.status === "starting"}
        onStart={(interview) => void call.start({ interview })}
        onSetUp={onSetUp}
      />
    );
  if (caller === "miso")
    return (
      <SceneStart
        minutesLine={minutesLine}
        failure={call.failure}
        connecting={call.status === "starting"}
        onSetUp={onSetUp}
        onRetry={() => void call.start()}
      />
    );
  return (
    <MicPrimer
      name={cast[caller].name}
      minutesLine={minutesLine}
      topics={caller === "pip" ? { topic, onTopic: setTopic } : undefined}
      failure={call.failure}
      connecting={call.status === "starting"}
      onStart={() => void call.start(caller === "pip" ? { topic } : {})}
    />
  );
}
