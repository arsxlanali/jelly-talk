import type { ReactNode } from "react";
import { SampleChat } from "@/components/ui/sample-chat";
import { showcaseOrder, type PlusFriend, type Showcased } from "@/features/billing/offer";
import { cast, castIds, takesCalls } from "@/features/characters/cast";
import { INTERVIEW_STEPS } from "@/features/characters/interview";
import { earVoices } from "@/features/characters/sound-pairs";
import { HearPair } from "@/features/ear/components/hear-pair";
import { EAR_GOES } from "@/features/ear/round";
import { MISO_CALL_SECONDS } from "@/features/billing/plans";
import { travelScenes } from "@/features/characters/travel-scenes";
import { PricingSection } from "@/features/billing/components/pricing-section";

const { sterling } = cast;

/** Says plainly that what is shown was written by us: nobody's real call or round is ever put on a page. */
function Example({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col gap-4">
      <figcaption className="text-sm font-semibold text-world-muted">{caption}</figcaption>
      {children}
    </figure>
  );
}

const card = "jelly-surface p-5 pt-6 jelly-card jelly-panel md:p-6 md:pt-7";

/** Two parts of the four in `reportSchema`, in the voice the feedback model is asked for. */
const reportSample = [
  {
    title: "Vocabulary",
    text: "You said “fine” for three different things. Say what changed: “They calmed down.”",
  },
  { title: "Next time", text: "Finish each story with how it ended." },
];

/** A round's ending as `RoundResult` shows it: the score, and one word the ear mixed up. */
const roundSample: { right: number; mixedUp: readonly [word: string, heardAs: string] } = {
  right: 12,
  mixedUp: ["cheap", "chip"],
};

/** Who writes a report after a call: the friends who take calls ("Pip or Sterling"), never Bloop's game. */
const reportWriters = new Intl.ListFormat("en", { type: "disjunction" }).format(
  castIds.filter(takesCalls).map((id) => cast[id].name),
);

/** Sterling's part, in one card: the question made for your job, and how the next interview opens. */
function SterlingBenefits() {
  return (
    <PricingSection
      id="benefit-question"
      title="Meet the hard question here first."
      lead={`Paste the job ad. Get ${INTERVIEW_STEPS} questions made for it.`}
    >
      <div className={card}>
        <Example caption="Example: an interview for a nurse">
          <SampleChat
            label="A sample interview"
            lines={[
              {
                from: "character",
                text: "Question three. Tell me about a time a family was upset with you.",
              },
              { from: "learner", text: "I talk with them and it was fine." },
              { from: "character", text: "What did you do, specifically?" },
            ]}
          />
          <p className="text-world-muted">Next time, {sterling.name} opens with the tip from this one.</p>
        </Example>
      </div>
    </PricingSection>
  );
}

/** Bloop's part, in one card: hear his game right here, then how a round ends. It trains the ear; it scores nothing. */
function BloopBenefits() {
  const [word, heardAs] = roundSample.mixedUp;
  return (
    <PricingSection
      id="benefit-ear"
      title="Ship or sheep? Your ear decides."
      lead={`Tap the word you heard. ${EAR_GOES} words, ${earVoices.length} voices.`}
    >
      <div className={`${card} flex flex-col gap-6`}>
        <Example caption="Try it: ship or sheep">
          <HearPair words={["ship", "sheep"]} voice={earVoices[0]} />
        </Example>
        <Example caption="Example: the end of a round">
          {/* Two lines, as the round's own result: the score, then a word it mixed up. */}
          <p className="font-display text-2xl leading-tight font-semibold">
            Your ear: {roundSample.right} of {EAR_GOES}
          </p>
          <p className="text-lg">
            <strong className="font-display">{word}</strong>
            <span className="text-world-muted"> you heard as </span>
            <strong className="font-display">{heardAs}</strong>
          </p>
        </Example>
      </div>
    </PricingSection>
  );
}

/**
 * Miso's part, in one card: how a scene ends, as the result shows it. What goes wrong in a scene is left out on
 * purpose, so nobody pays to be told the surprise.
 */
function MisoBenefits() {
  return (
    <PricingSection
      id="benefit-scene"
      title="Rehearse the trip before you take it."
      lead={`Miso plays the person at the counter. You have ${MISO_CALL_SECONDS / 60} minutes to get what you came for.`}
    >
      <div className={card}>
        <Example caption="Example: the end of a café scene">
          <p className="font-display text-2xl leading-tight font-semibold">{travelScenes.cafe.won}</p>
          <SampleChat
            label="A sample moment from a scene"
            lines={[
              { from: "character", text: "Here’s the menu. What can I get you?" },
              { from: "learner", text: "I want something, but no meat please." },
            ]}
          />
          <p className="font-display text-2xl leading-tight font-semibold text-success">
            <span className="sr-only">Better: </span>Could I have something without meat?
          </p>
        </Example>
      </div>
    </PricingSection>
  );
}

const benefitsOf: Record<Showcased, () => ReactNode> = {
  sterling: SterlingBenefits,
  bloop: BloopBenefits,
  miso: MisoBenefits,
};

/**
 * What changes for the learner with Plus, each shown rather than described: the friend the visitor came for first,
 * then the other friends, then the report every call gets. Only what the code does today.
 */
export function PlusBenefits({ friend }: { friend: PlusFriend }) {
  return (
    <>
      {showcaseOrder(friend).map((id) => {
        const Benefits = benefitsOf[id];
        return <Benefits key={id} />;
      })}
      <PricingSection
        id="benefit-report"
        title="Know the one thing to work on next."
        lead={`After every call with ${reportWriters}: the one thing to fix next.`}
      >
        <div className={card}>
          <Example caption="Example: part of a report">
            <dl className="flex flex-col gap-5">
              {reportSample.map(({ title, text }) => (
                <div key={title} className="flex flex-col gap-1">
                  <dt className="font-semibold text-world-muted">{title}</dt>
                  <dd className="font-display text-2xl leading-tight font-semibold text-pretty">{text}</dd>
                </div>
              ))}
            </dl>
          </Example>
        </div>
      </PricingSection>
    </>
  );
}
