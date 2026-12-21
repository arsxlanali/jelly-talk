"use client";

import { Switch } from "@/components/ui/switch";
import { useConsent } from "@/features/consent/hooks/use-consent";
import { setAnalyticsConsent } from "@/lib/analytics";

/**
 * Changes the answer later, as easily as it was given: the whole card is the switch's label. Not answered yet is off
 * too, because nothing is counted before a yes. Nothing at all when analytics is off: there is nothing to choose.
 */
export function ConsentSwitch() {
  const consent = useConsent();
  if (!consent) return null;
  const on = consent === "granted";
  return (
    <label className="jelly-surface flex cursor-pointer items-center gap-4 py-4 pr-4 pl-5 text-world-ink jelly-card jelly-panel">
      <span className="flex-1">
        <span id="count-visits" className="block font-display text-xl font-semibold">
          Count my visits
        </span>
        <span id="count-visits-state" className="block text-base text-world-muted">
          {on ? "On. Thank you, it helps." : "Off. Nothing is counted."}
        </span>
      </span>
      <Switch
        checked={on}
        onChange={setAnalyticsConsent}
        labelledBy="count-visits"
        describedBy="count-visits-state"
      />
    </label>
  );
}
