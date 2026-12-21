// The slim build: half the size of the default one (60 kB gzip against 121), and it has no session replay,
// autocapture or surveys in it to switch on by mistake.
import posthog, { type BeforeSendFn } from "posthog-js/dist/module.slim";
import { POSTHOG_HOST, type BrowserEvents } from "./analytics-events";

/** Read straight from process.env: Next inlines NEXT_PUBLIC_* only where it is written out in full. */
const analyticsKey = () => process.env.NEXT_PUBLIC_POSTHOG_KEY;

type OwnProperty = { [E in keyof BrowserEvents]: keyof BrowserEvents[E] }[Exclude<
  keyof BrowserEvents,
  "landing_viewed"
>];
/** Our own properties. A Record, so an event that gains one doesn't compile until it is listed here. */
const ownProperties: Record<OwnProperty, true> = {
  character: true,
  is_anonymous: true,
  seconds: true,
  ended_by: true,
  status: true,
  source: true,
  plan: true,
  tier: true,
  reason: true,
  contrast: true,
  right: true,
  of: true,
};
/** What PostHog needs to accept an event (project, browser), and the campaign words we put in our own links. */
const allowed = new Set([...Object.keys(ownProperties), "token", "distinct_id"]);
const campaign = new Set(["utm_source", "utm_medium", "utm_campaign"]);

const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;

/** Page addresses hold call ids (/result/<id>) and query strings: keep the route, drop both. */
function withoutIds(value: unknown): unknown {
  if (typeof value !== "string" || !/^(https?:\/)?\//.test(value)) return value;
  return value.replace(/[?#].*$/, "").replace(UUID, "[id]");
}

/**
 * PostHog reads the page's address into properties of its own: ad click ids (fbclid, ttclid), search words, and any
 * text someone puts in a link's utm_*. Its technical properties start with `$`; of the rest only the listed ones go,
 * so one added by an SDK update stays here. `$session_entry_*` are second copies of the same address.
 */
function mayLeave(name: string, value: unknown): boolean {
  if (campaign.has(name)) return typeof value === "string" && /^[\w.-]{1,40}$/.test(value);
  if (name.startsWith("$")) return !name.startsWith("$session_entry_");
  return allowed.has(name);
}

/** Runs on every event just before it is sent. */
export const cleanProperties: BeforeSendFn = (event) =>
  event && {
    ...event,
    properties: Object.fromEntries(
      Object.entries(event.properties)
        .filter(([name, value]) => mayLeave(name, value))
        .map(([name, value]) => [name, withoutIds(value)]),
    ),
  };

/**
 * Starts PostHog before the page hydrates. Without a key (local) nothing is started; with one, nothing is stored or
 * sent until the visitor says yes (ADR 0012).
 */
export function startAnalytics(): void {
  const key = analyticsKey();
  if (!key) return;
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || POSTHOG_HOST,
    defaults: "2026-08-30",
    // Only the events in BrowserEvents: nothing captured on its own, and no settings fetched that could change that.
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    // We never identify anyone. The localhost marker has to go too: it sends an event of its own to open a profile.
    person_profiles: "never",
    internal_or_test_user_hostname: null,
    before_send: cleanProperties,
    opt_out_capturing_by_default: true,
    opt_out_persistence_by_default: true,
  });
}

/** What the visitor said to being measured; undefined when there is nothing to ask, because analytics is off. */
export type Consent = "pending" | "granted" | "denied" | undefined;

export function analyticsConsent(): Consent {
  return analyticsKey() ? posthog.get_explicit_consent_status() : undefined;
}

const consentListeners = new Set<() => void>();

/** Yes starts measuring; no stops it and deletes the visitor id. PostHog remembers the answer in this browser. */
export function setAnalyticsConsent(allow: boolean): void {
  const key = analyticsKey();
  if (!key) return;
  // Without `false` PostHog sends an event of its own for the yes.
  if (allow) posthog.opt_in_capturing({ captureEventName: false });
  else {
    posthog.opt_out_capturing();
    // It deletes the visitor id but leaves the tab's own id behind.
    for (const name of Object.keys(sessionStorage)) {
      if (name.startsWith(`ph_${key}_`)) sessionStorage.removeItem(name);
    }
  }
  consentListeners.forEach((listener) => listener());
}

/** Calls back when the answer changes, here or in another tab. */
export function onConsentChange(listener: () => void): () => void {
  consentListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    consentListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Records one product event. The types are the privacy rule: only the listed names and values compile. */
export function track<E extends keyof BrowserEvents>(event: E, properties: BrowserEvents[E]): void {
  if (analyticsKey()) posthog.capture(event, properties);
}

/** This browser's PostHog id, to hand to checkout; undefined unless the visitor agreed to be measured. */
export function analyticsId(): string | undefined {
  return analyticsConsent() === "granted" ? posthog.get_distinct_id() : undefined;
}
