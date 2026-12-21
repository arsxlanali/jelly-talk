// The slim build: half the size of the default one (60 kB gzip against 121), and it has no session replay,
// autocapture or surveys in it to switch on by mistake.
import posthog, { type BeforeSendFn } from "posthog-js/dist/module.slim";
import { POSTHOG_HOST, type BrowserEvents } from "./analytics-events";

/** Read straight from process.env: Next inlines NEXT_PUBLIC_* only where it is written out in full. */
const analyticsKey = () => process.env.NEXT_PUBLIC_POSTHOG_KEY;

const UUID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;

/** Page addresses hold call ids (/result/<id>) and query strings: keep the route, drop both. */
function withoutIds(value: unknown): unknown {
  if (typeof value !== "string" || !/^(https?:\/)?\//.test(value)) return value;
  return value.replace(/[?#].*$/, "").replace(UUID, "[id]");
}

/** PostHog adds the page's address to every event by itself; this runs on each one just before it is sent. */
export const cleanAddresses: BeforeSendFn = (event) =>
  event && {
    ...event,
    properties: Object.fromEntries(
      Object.entries(event.properties).map(([name, value]) => [name, withoutIds(value)]),
    ),
  };

/** Starts PostHog before the page hydrates. Without a key (local, CI) nothing is loaded, stored or sent. */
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
    person_profiles: "identified_only",
    before_send: cleanAddresses,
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
