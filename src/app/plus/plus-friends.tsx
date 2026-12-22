import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { PlusFriend } from "@/features/billing/offer";
import { goLabel, lockedCast } from "@/features/characters/cast";
import { JellyPoster } from "@/features/jelly/components/jelly-poster";
import { PricingSection } from "@/features/billing/components/pricing-section";

/** The newest friend, so a visitor who has been here before sees what changed. */
const justArrived: PlusFriend = "miso";

/** Who comes with Plus, straight from the cast, as a short roster: their pitches are in their own sections above. */
export function PlusFriends({ plus }: { plus: boolean }) {
  return (
    <PricingSection id="friends" title="Who comes with Plus">
      <ul className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-10">
        {lockedCast.map(({ id, name, mode, look }) => (
          <li key={id} data-world={id} className="flex items-center gap-3">
            <JellyPoster id={`friend-${id}`} look={look} className="size-20 shrink-0" />
            <div className="flex flex-col items-start gap-2">
              <h3 className="font-display text-xl leading-tight font-semibold">
                {name}: {mode.toLowerCase()}
              </h3>
              {id === justArrived && <p className="text-world-muted">Just arrived</p>}
              {plus && (
                <Link href={`/talk/${id}`} data-world={id} className={buttonClass({ size: "sm" })}>
                  {goLabel(id)}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </PricingSection>
  );
}
