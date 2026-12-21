"use client";

import { Button } from "@/components/ui/button";
import { useConsent } from "@/features/consent/hooks/use-consent";
import { setAnalyticsConsent } from "@/lib/analytics";

/**
 * The two answers, always the same kind and size: a "no" that is harder to find than the "yes" isn't a choice. The
 * current answer is pressed. Nothing when analytics is off, because then there is nothing to choose.
 */
export function ConsentButtons() {
  const consent = useConsent();
  if (!consent) return null;
  return (
    <div role="group" aria-label="Measuring your visits" className="flex shrink-0 gap-2">
      <Button
        kind="soft"
        size="sm"
        aria-pressed={consent === "denied"}
        onClick={() => setAnalyticsConsent(false)}
      >
        No thanks
      </Button>
      <Button
        kind="soft"
        size="sm"
        aria-pressed={consent === "granted"}
        onClick={() => setAnalyticsConsent(true)}
      >
        Allow
      </Button>
    </div>
  );
}
