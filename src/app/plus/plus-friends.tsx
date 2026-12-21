import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { comingCast, goLabel, readyPlusCast } from "@/features/characters/cast";
import { JellyPoster } from "@/features/jelly/components/jelly-poster";
import { PricingSection } from "@/features/billing/components/pricing-section";

/**
 * Who comes with Plus, straight from the cast: a friend who takes calls gets a card in their own colours, and one who
 * doesn't yet is named without being sold (their `pitch` would already promise something). Making a friend callable
 * moves them up by itself.
 */
export function PlusFriends({ plus }: { plus: boolean }) {
  return (
    <PricingSection id="friends" title="Who comes with Plus">
      <div className="flex flex-col gap-8">
        <ul className="flex flex-col gap-4">
          {readyPlusCast.map(({ id, name, mode, pitch, look }) => (
            // The world is set around the card: on the card itself it would undo the card's pale colours.
            <li key={id} data-world={id}>
              <div className="jelly-surface flex flex-col items-start gap-4 p-5 jelly-card jelly-panel sm:flex-row sm:items-center sm:gap-6">
                <JellyPoster id={`friend-${id}`} look={look} className="-my-2 size-32 shrink-0" />
                <div className="flex flex-col items-start gap-2">
                  <h3 className="font-display text-2xl leading-tight font-semibold">
                    {name}: {mode.toLowerCase()}
                  </h3>
                  <p className="text-lg text-pretty">{pitch}</p>
                  {plus && (
                    <Link
                      href={`/talk/${id}`}
                      data-world={id}
                      className={`mt-2 ${buttonClass({ size: "md" })}`}
                    >
                      {goLabel(id)}
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {comingCast.length > 0 && (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-4 sm:flex-row sm:gap-10">
              {comingCast.map(({ id, name, mode, look }) => (
                <li key={id} className="flex items-center gap-3">
                  <JellyPoster id={`friend-${id}`} look={look} className="size-20 shrink-0 opacity-60" />
                  <div>
                    <h3 className="font-display text-xl leading-tight font-semibold">
                      {name}: {mode.toLowerCase()}
                    </h3>
                    <p className="text-world-muted">Can’t take calls yet</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-lg">When they’re ready, they join your Plus at no extra cost.</p>
          </div>
        )}
      </div>
    </PricingSection>
  );
}
