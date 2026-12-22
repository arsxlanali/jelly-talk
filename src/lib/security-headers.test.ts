import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const hosts = {
  supabaseUrl: "https://abcd.supabase.co",
  posthogHost: "https://eu.i.posthog.com",
  dev: false,
};
const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((part) => part.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

describe("the content security policy", () => {
  it("lets the browser talk only to our site, Supabase, Gemini Live and PostHog", () => {
    expect(directive(contentSecurityPolicy(hosts), "connect-src")).toEqual([
      "'self'",
      "https://abcd.supabase.co",
      "wss://generativelanguage.googleapis.com",
      "https://eu.i.posthog.com",
    ]);
  });

  it("lets sign-in and checkout leave for Supabase, Google and Stripe, and nowhere else", () => {
    expect(directive(contentSecurityPolicy(hosts), "form-action")).toEqual([
      "'self'",
      "https://abcd.supabase.co",
      "https://accounts.google.com",
      "https://checkout.stripe.com",
      "https://billing.stripe.com",
    ]);
  });

  it("never allows any host, embedding or plugins", () => {
    const policy = contentSecurityPolicy(hosts);
    expect(policy).not.toMatch(/(^|\s)\*(\s|;|$)/);
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
  });

  it("allows eval only for the dev server", () => {
    expect(directive(contentSecurityPolicy(hosts), "script-src")).not.toContain("'unsafe-eval'");
    expect(directive(contentSecurityPolicy({ ...hosts, dev: true }), "script-src")).toContain(
      "'unsafe-eval'",
    );
  });

  it("leaves out a host that isn't configured, rather than writing a broken one", () => {
    const policy = contentSecurityPolicy({ ...hosts, supabaseUrl: undefined, posthogHost: "not a url" });
    expect(directive(policy, "connect-src")).toEqual(["'self'", "wss://generativelanguage.googleapis.com"]);
  });

  it("comes with the other headers: no sniffing, and the mic for this site only", () => {
    const sent = Object.fromEntries(securityHeaders(hosts).map(({ key, value }) => [key, value]));
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    expect(sent["Permissions-Policy"]).toContain("microphone=(self)");
  });
});
