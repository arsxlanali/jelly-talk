"use client";

import { Button } from "@/components/ui/button";
import { Offer } from "@/components/ui/offer";
import { MISO_CALL_SECONDS } from "@/features/billing/plans";
import { travelScenes, travelSceneSchema, type TravelScene } from "@/features/characters/travel-scenes";
import type { CallFailure } from "../hooks/use-live-call";
import { failureCopy } from "./call-panels";
import { ChoiceRow, SetupPanel, StepHeader, useChoice, useSteps } from "./setup-panel";

const SCENE_MINUTES = MISO_CALL_SECONDS / 60;

type StartProps = {
  /** What is left of the member's minutes, and what a scene takes. Absent until known. */
  minutesLine?: string;
  failure?: CallFailure;
  connecting: boolean;
  /** Opens the scenes on the stage: Miso steps aside and they come in. */
  onSetUp: () => void;
  /** The scene that didn't start, once more. */
  onRetry: () => void;
};

/** Miso under the stage, like every friend: a card, one button and the small print. The button opens the scenes. */
export function SceneStart({ minutesLine, failure, connecting, onSetUp, onRetry }: StartProps) {
  return (
    <Offer
      card={
        failure ? (
          <p role="alert">{failureCopy[failure]}</p>
        ) : (
          <p>
            Bags packed, tickets ready.{" "}
            <span className="text-world-muted">I’ll play the people you meet. You do the talking.</span>
          </p>
        )
      }
      action={
        <Button size="lg" disabled={connecting} onClick={failure ? onRetry : onSetUp}>
          {connecting ? "Calling Miso…" : failure ? "Try again" : "Pick a scene"}
        </Button>
      }
      note={
        <>
          {minutesLine && <span className="block">{minutesLine}</span>}
          {!minutesLine && `Up to ${SCENE_MINUTES} minutes. `}
          Your browser will ask for the microphone.
        </>
      }
    />
  );
}

type Step = { at: "where" } | { at: "card"; scene: TravelScene };

const STEPS = 2;

type SetupProps = {
  /** The scene as it is picked, or undefined when back at the choice: the stage becomes that place. */
  onScene: (scene: TravelScene | undefined) => void;
  onDone: (scene: TravelScene) => void;
  onClose: () => void;
};

/** The scenes, on the stage beside Miso: where to go, then the scene's card, which starts the call. */
export function SceneSetup({ onScene, onDone, onClose }: SetupProps) {
  const { step, back, go, goBack } = useSteps<Step>({ at: "where" });
  return (
    <SetupPanel stepKey={step.at} back={back} onClose={onClose}>
      {step.at === "where" ? (
        <WhereStep
          onPick={(scene) => {
            onScene(scene);
            go({ at: "card", scene });
          }}
          onClose={onClose}
        />
      ) : (
        <SceneCard
          scene={step.scene}
          onBack={() => {
            onScene(undefined);
            goBack({ at: "where" });
          }}
          onStart={() => onDone(step.scene)}
          onClose={onClose}
        />
      )}
    </SetupPanel>
  );
}

function WhereStep({ onPick, onClose }: { onPick: (scene: TravelScene) => void; onClose: () => void }) {
  const { chosen, choose } = useChoice();
  return (
    <>
      <StepHeader step={1} of={STEPS} title="Where are we going?" onClose={onClose} />
      <ul className="flex flex-col gap-2">
        {travelSceneSchema.options.map((scene) => (
          <ChoiceRow
            key={scene}
            title={travelScenes[scene].label}
            hint={travelScenes[scene].goal}
            chosen={chosen === scene}
            onClick={() => choose(scene, () => onPick(scene))}
          />
        ))}
      </ul>
    </>
  );
}

type CardProps = { scene: TravelScene; onBack: () => void; onStart: () => void; onClose: () => void };

/** What the learner needs before they walk in: the goal, invented facts to use, and phrases that help. */
function SceneCard({ scene, onBack, onStart, onClose }: CardProps) {
  const { goal, facts, phrases } = travelScenes[scene];
  return (
    <>
      <StepHeader step={2} of={STEPS} title={goal} onBack={onBack} onClose={onClose} />
      <dl className="flex flex-col gap-1 text-lg">
        {facts.map(({ label, value }) => (
          <div key={label} className="flex gap-3">
            <dt className="w-28 shrink-0 text-world-muted">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">Might help</h3>
        <ul className="flex flex-col items-start gap-2">
          {phrases.map((phrase) => (
            <li key={phrase} className="rounded-md bg-world-soft px-3 py-2">
              “{phrase}”
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col items-center gap-2">
        {/* Its own world again: the card around it turns every button pale, and this is the main action. */}
        <Button data-world="miso" size="lg" onClick={onStart} className="w-full">
          Start the scene
        </Button>
        <p className="text-sm text-world-muted">Uses {SCENE_MINUTES} minutes</p>
      </div>
    </>
  );
}

/** During the scene, under the clock: what the learner came for, and the facts they can use. */
export function SceneGoal({ scene }: { scene: TravelScene }) {
  const { goal, facts } = travelScenes[scene];
  return (
    <>
      <span className="block text-base text-world-ink">{goal}</span>
      <span className="flex flex-wrap justify-center gap-x-4 font-normal">
        {facts.map(({ label, value }) => (
          <span key={label}>
            {label}: {value}
          </span>
        ))}
      </span>
    </>
  );
}
