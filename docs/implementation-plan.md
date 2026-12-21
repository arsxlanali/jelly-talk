# Implementation plan

Product research and proposed longer-term evolution are indexed in [product/README.md](product/README.md).
That proposal does not replace the agreed take-home scope or authorize feature implementation.

Ordered by risk: prove the hardest unknown first, then build the journey in slices that each work end to end and
are deployed. Each slice starts with a `new-slice` plan that the engineer approves, and ends with the `verify` skill and commits.

Clock: started 2026-12-19. Target: deployed core journey by about hour 36, polish and docs by about hour 60.

| #   | Slice                                                                                                                                                            | Done when                                                                                                                                            | Est. |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0   | **Foundation** ✅ (repo, tooling, CI, Claude Code config, docs, GitHub, Vercel, Supabase)                                                                        | CI green, empty app live on Vercel                                                                                                                   | 3 h  |
| 1   | **Voice spike** ✅: mic → Gemini Live → speaker in the browser, token minted by our route, deployed                                                              | A 1-minute two-way chat works on the live URL in Chrome and Safari (desktop + iPhone); latency measured; model and API version confirmed in the docs | 4 h  |
| 2   | **Jelly engine (Pip)** ✅ (WebGL2 SDF instead of SVG, ADR 0007): SVG body, spring, 5 states, mouth from output loudness, reduced motion                          | Pip idles, listens, thinks, speaks and is happy at 60 fps on a phone                                                                                 | 5 h  |
| 3   | **Talk screen** ✅: call controls, timer, live captions, "say it better" chip, end of call                                                                       | 3-minute call with Pip from the landing page with no sign-up; mic-denied and dropped-call states                                                     | 4 h  |
| 4   | **Landing** ✅: the cast (locked characters idle), one CTA, the type and layout from the engineer's references                                                   | A stranger presses "Talk to Pip" within 10 s without instructions                                                                                    | 3 h  |
| 5   | **Data + auth** ✅: migrations (all tables, RLS), anonymous sign-in, `sessions` written                                                                          | RLS tests pass; an anonymous user's session is stored and only they can read it                                                                      | 3 h  |
| 6   | **Feedback + result** ✅: finish route, Gemini Flash JSON, result screen (3 fixes, best sentence, fillers, blurred full report)                                  | Result appears < 5 s after the call; the schema is validated; the cost is logged                                                                     | 4 h  |
| 7   | **Paywall + Stripe** ✅: plans, email link, Checkout with a 7-day trial, webhook → `subscriptions`, entitlements                                                 | A test card unlocks Plus; replaying the webhook is idempotent                                                                                        | 4 h  |
| 8   | **Sterling unlocked** ✅: second character, interview prompt, locked → unlocked transition                                                                       | After paying, Sterling walks in and a call works                                                                                                     | 2 h  |
| 9   | **Caps and guards** ✅: daily seconds, per-IP limit, global spend ceiling, cap-reached screen                                                                    | Unit tests on every guard; the cap ends a call server-side                                                                                           | 3 h  |
| 10  | **Analytics** ✅ (with consent, ADR 0012): PostHog events from architecture §8, the funnel dashboard                                                             | The funnel shows a full test run                                                                                                                     | 1 h  |
| 11  | **Polish** ⏳ (CSP headers left): states, mobile, a11y, `ui-reviewer` + `web-design-guidelines` passes, CSP headers                                              | No blocker findings; e2e journey green on mobile and desktop                                                                                         | 5 h  |
| 12  | **Ship** ⏳ (README and note done; e2e against production, video and agent logs left): README, submission note, seed/demo, e2e against production, video outline | Submission checklist in AGENTS.md all ticked                                                                                                         | 4 h  |

**Cut first if time runs short:** the "say it better" chip during the call (keep it on the result screen), memory
across calls, the View Transitions animation, the PostHog dashboard (keep the events).

**Never cut:** the first-minute experience, a working test checkout that unlocks Sterling, the spend guards, the video.

## Open decisions (the engineer's)

1. Typefaces and 3–5 layout references (before slice 4; slice 2 can go ahead without them).
2. Product name (working name in `package.json`: `jelly-talk`). It must not echo the Jellico reference.
3. GitHub repo name (private) and the Vercel project name.
