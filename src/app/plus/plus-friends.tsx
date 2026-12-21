import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { isShowcased } from "@/features/billing/offer";
import { comingCast, goLabel, readyPlusCast } from "@/features/characters/cast";
import { JellyPoster } from "@/features/jelly/components/jelly-poster";
import { PricingSection } from "@/features/billing/components/pricing-section";

/**
 * Who comes with Plus, straight from the cast, as a short roster: a friend with their own section above is only
 * named (no pitch twice), a ready one without a section yet gets their pitch, and one who isn't ready is named
 * without being sold. Making a friend ready moves them up by itself.
 */
export function PlusFriends({ plus }: { plus: boolean }) {
  return (
    <PricingSection id="friends" title="Who comes with Plus">
      <div className="flex flex-col gap-6">
        <ul className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-10">
          {readyPlusCast.map(({ id, name, mode, pitch, look }) => (
            <li key={id} data-world={id} className="flex items-center gap-3">
              <JellyPoster id={`friend-${id}`} look={look} className="size-20 shrink-0" />
              <div className="flex flex-col items-start gap-2">
                <h3 className="font-display text-xl leading-tight font-semibold">
                  {name}: {mode.toLowerCase()}
                </h3>
                {!isShowcased(id) && <p className="text-pretty">{pitch}</p>}
                {plus && (
                  <Link href={`/talk/${id}`} data-world={id} className={buttonClass({ size: "sm" })}>
                    {goLabel(id)}
                  </Link>
                )}
              </div>
            </li>
          ))}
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
        {comingCast.length > 0 && (
          <p className="text-lg">When they’re ready, they join your Plus at no extra cost.</p>
        )}
      </div>
    </PricingSection>
  );
}
