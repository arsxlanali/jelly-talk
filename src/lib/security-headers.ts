/**
 * The headers every page is sent with (next.config.ts). The Content Security Policy lists the only places the browser
 * may load from or talk to, so a script that got into a page could not send anything anywhere else.
 *
 * Scripts and styles keep 'unsafe-inline': a nonce needs every page rendered per request, which Partial Prerendering
 * (cacheComponents) rules out (Next's CSP guide), and the jelly sets inline styles every frame. What the policy holds
 * tight is where data can go: connect-src, form-action, frame-ancestors.
 */

/** Gemini Live's voice socket: the browser opens it with a short-lived token minted by our server. */
const GEMINI_LIVE = "wss://generativelanguage.googleapis.com";
/** Signed-in learners' Google photos (src/lib/avatar.ts). */
const GOOGLE_PHOTOS = "https://lh3.googleusercontent.com";
/** Where sign-in and payment send the visitor: Supabase's authorize page, then Google; Stripe's hosted pages. */
const LEAVE_FOR = [
  "https://accounts.google.com",
  "https://checkout.stripe.com",
  "https://billing.stripe.com",
];

export type PolicyHosts = {
  /** The bare Supabase project URL (NEXT_PUBLIC_SUPABASE_URL). */
  supabaseUrl: string | undefined;
  /** PostHog's ingestion host (NEXT_PUBLIC_POSTHOG_HOST), e.g. https://us.i.posthog.com. */
  posthogHost: string;
  /** `next dev` needs eval for React's debugging; production never does. */
  dev: boolean;
};

/** A configured URL's origin, or nothing when it is unset or not a URL (the env schemas report those). */
const originOf = (url: string | undefined): string[] =>
  url && URL.canParse(url) ? [new URL(url).origin] : [];

export function contentSecurityPolicy({ supabaseUrl, posthogHost, dev }: PolicyHosts): string {
  const supabase = originOf(supabaseUrl);
  // Only PostHog's ingestion host: we load none of its scripts (disable_external_dependency_loading, analytics.ts).
  const posthog = originOf(posthogHost);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", GOOGLE_PHOTOS],
    "font-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "connect-src": ["'self'", ...supabase, GEMINI_LIVE, ...posthog],
    "worker-src": ["'self'", "blob:"],
    "form-action": ["'self'", ...supabase, ...LEAVE_FOR],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
  };
  const policy = Object.entries(directives).map(([name, sources]) => `${name} ${sources.join(" ")}`);
  return [...policy, ...(dev ? [] : ["upgrade-insecure-requests"])].join("; ");
}

/** Every response's security headers: the policy, plus no sniffing, no referrer path abroad, the mic only here. */
export function securityHeaders(hosts: PolicyHosts): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(hosts) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=()" },
  ];
}
