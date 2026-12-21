import type { ReactNode } from "react";
import { SampleChat } from "@/components/ui/sample-chat";
import { cast } from "@/features/characters/cast";
import { INTERVIEW_STEPS } from "@/features/characters/interview";
import { JellyPoster } from "@/features/jelly/components/jelly-poster";
import { PricingSection } from "@/features/billing/components/pricing-section";

const { sterling } = cast;

/** Says plainly that what is shown was written by us: nobody's real call is ever put on a page. */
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

/**
 * What changes for the learner with Plus, each shown rather than described. Only what the code does today: the five
 * questions, the job ad and the follow-ups (character-prompts.ts), the report (feedback-model.ts), and the tip from the
 * last interview (readLastInterview).
 */
export function PlusBenefits() {
  return (
    <>
      <PricingSection
        id="benefit-question"
        title="Meet the hard question here first."
        lead={`Tell ${sterling.name} the job, or paste the ad. You get ${INTERVIEW_STEPS} questions made for it, and a follow-up when an answer is vague.`}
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
          </Example>
        </div>
      </PricingSection>
      <PricingSection
        id="benefit-report"
        title="Know the one thing to work on next."
        lead={`After every call with ${cast.pip.name} or ${sterling.name}, the full report covers your fluency, grammar and vocabulary, and names your next step.`}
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
      <PricingSection
        id="benefit-memory"
        title="Come back, and he picks up where you left off."
        lead={`${sterling.name} opens your next interview with the tip from your last one.`}
      >
        <Example caption="Example: how a second interview can start">
          <div className="flex items-end gap-2 md:gap-4">
            <JellyPoster
              id="benefit-sterling"
              look={sterling.look}
              className="-ml-4 size-28 shrink-0 md:size-40"
            />
            <blockquote className="jelly-surface mb-6 p-5 text-lg text-pretty jelly-card jelly-panel md:mb-10 md:text-xl">
              Welcome back. Last time’s tip: finish the story with how it ended. Question one. Tell me about
              yourself.
            </blockquote>
          </div>
        </Example>
      </PricingSection>
    </>
  );
}
