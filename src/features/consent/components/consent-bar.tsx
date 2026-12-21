import { Button } from "@/components/ui/button";
import { PrivacyLink } from "@/components/ui/privacy-link";
import type { CastId } from "@/features/characters/cast";
import { setAnalyticsConsent } from "@/lib/analytics";

/**
 * Asks once whether we may count this visit; the page works the same while it waits. It stands where the landing's
 * bottom bar does and stays as low: the chapters keep only that much room free under their own buttons. The answers
 * are the same kind and width: a "no" that is harder to see than the "yes" isn't a choice.
 */
export function ConsentBar({ world }: { world: CastId }) {
  return (
    <section
      aria-label="May we count your visit?"
      data-world={world}
      className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4"
    >
      <div className="jelly-surface flex w-full max-w-xl items-center gap-3 py-2 pr-2 pl-4 text-world-ink jelly-card jelly-panel sm:pl-6">
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <strong className="font-semibold">May we count your visit?</strong> Never your words.{" "}
          <PrivacyLink>What we store</PrivacyLink>
        </p>
        <div className="flex shrink-0 gap-2">
          <Button kind="pale" size="sm" className="min-w-16" onClick={() => setAnalyticsConsent(false)}>
            No
          </Button>
          <Button kind="pale" size="sm" className="min-w-16" onClick={() => setAnalyticsConsent(true)}>
            Yes
          </Button>
        </div>
      </div>
    </section>
  );
}
