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

/** Starts PostHog before the page hydrates. Without a key (local) nothing is started, stored or sent. */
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
  });
}

/** Records one product event. The types are the privacy rule: only the listed names and values compile. */
export function track<E extends keyof BrowserEvents>(event: E, properties: BrowserEvents[E]): void {
  if (analyticsKey()) posthog.capture(event, properties);
}

/** This browser's PostHog id, to hand to checkout; undefined when analytics is off. */
export function analyticsId(): string | undefined {
  return analyticsKey() ? posthog.get_distinct_id() : undefined;
}
