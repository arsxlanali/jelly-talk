import { SampleChat } from "@/components/ui/sample-chat";
import { travelScenes, type TravelScene } from "@/features/characters/travel-scenes";
import type { SceneResult } from "../schema";

/** A scene as the result screen shows it: which one was played, and how it ended. */
export type PlayedScene = { id: TravelScene; result: SceneResult };

/** The screen's title: did they get what they came for? */
export function sceneTitle({ id, result }: PlayedScene): string {
  const titles: Record<SceneResult["outcome"], string> = {
    got_it: travelScenes[id].won,
    partly: "Nearly.",
    not_yet: "Not this time.",
  };
  return titles[result.outcome];
}

/** Who dealt with what went wrong, said plainly: a win Miso helped with is still a win. */
const surpriseLine: Record<SceneResult["surprise"], string> = {
  handled: "Something went wrong, and you dealt with it yourself.",
  helped: "Something went wrong, and Miso helped you through it.",
  missed: "Something went wrong, and it was still open when the scene ended.",
};

/**
 * How the scene ended: the learner's words that decided it, the moment that mattered with the line that works there,
 * and one thing to try next. Quotes were checked against the transcript on the server; a missing one is left out.
 */
export function SceneOutcome({ result }: { result: SceneResult }) {
  const { evidence, surprise, counterLine, tryNext } = result;
  return (
    <section
      aria-labelledby="scene-title"
      className="jelly-surface flex flex-col gap-5 p-5 jelly-card jelly-panel"
    >
      <h2 id="scene-title" className="font-display text-2xl font-semibold">
        How it went
      </h2>
      <p>{surpriseLine[surprise]}</p>
      {evidence && (
        <div className="flex flex-col gap-1">
          <h3 className="font-semibold">The words that decided it</h3>
          <blockquote className="text-xl">“{evidence}”</blockquote>
        </div>
      )}
      <div className="flex flex-col gap-4">
        <h3 className="font-semibold">The moment that mattered</h3>
        <SampleChat
          label="What was said"
          lines={[
            { from: "character", text: counterLine.heard },
            ...(counterLine.said ? [{ from: "learner" as const, text: counterLine.said }] : []),
          ]}
        />
        <p className="font-display text-2xl leading-tight font-semibold text-success md:text-3xl">
          <span className="sr-only">A line that works: </span>
          {counterLine.better}
        </p>
      </div>
      <p>
        <strong className="font-semibold">Next time:</strong> {tryNext}
      </p>
    </section>
  );
}
