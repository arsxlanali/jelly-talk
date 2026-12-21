import { useSyncExternalStore } from "react";
import { analyticsConsent, onConsentChange, type Consent } from "@/lib/analytics";

/** The visitor's answer to being measured, live; undefined on the server and when analytics is off. */
export function useConsent(): Consent {
  return useSyncExternalStore(onConsentChange, analyticsConsent, () => undefined);
}
