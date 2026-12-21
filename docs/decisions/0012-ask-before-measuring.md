# 0012: Ask before measuring a visit

- **Status:** accepted
- **Date:** 2026-12-21

## Context

PostHog keeps a random visitor id in the browser. We use it to see where people leave between landing and payment, and
to join a payment to its visit. EU and UK rules (ePrivacy) ask for consent before storing anything that the service
doesn't strictly need, and that id is not needed to talk to Pip. The login cookie is.

## Options

- **A. No id, no question.** PostHog's cookieless mode counts visits with a hash made on its server. Nothing to ask, but
  a payment can't be joined to its visit, and a returning visitor looks new.
- **B. Keep the id and ask.** The funnel stays whole for those who say yes; we see nothing of the others.

## Decision

**B**, chosen by the engineer.

- **Nothing before the answer.** `opt_out_capturing_by_default` and `opt_out_persistence_by_default`: until a yes,
  PostHog stores nothing and sends nothing. `landing_viewed` is sent at the yes, not at the load.
- **A no is a no.** We don't count decliners without a cookie instead, though PostHog can. The webhook sends no
  `checkout_completed` for them either; Stripe has the true number of payments.
- **Asked once, on the landing, in the bottom bar's place.** It is as low as that bar, so it never covers "Talk to Pip".
  "No" and "Yes" are the same kind of button at the same width, and nothing waits for one.
- **Changed any time with a switch on `/privacy`**, which also says what we store and who handles it. A no there deletes the ids.

## Consequences

- The numbers in PostHog are those of the people who agreed, so use them as ratios between steps, not as totals.
  Someone who lands straight on `/talk` or `/plus` is never asked, so they aren't counted.
- `/privacy` describes the code. A change to what is stored, or a new service, changes that page in the same PR.
- The deletion address comes from `CONTACT_EMAIL`. Without it the page leaves that part out, so set it before launch.
- This is an engineer's reading of the rules. Have the wording checked before a real launch in the EU.
