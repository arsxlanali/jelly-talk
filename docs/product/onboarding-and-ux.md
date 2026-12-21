# Onboarding, screen specifications and character interaction

Proposal; preserve DESIGN.md and the established cast. Source review covered DESIGN.md, globals.css, cast/palette, jelly brain/renderer/director, call prompts, ADRs 0006–0008, existing call UX research and a historical mobile type board. That board uses earlier fonts; the current source is Fredoka + Atkinson Hyperlegible Next. No live UI or competitor interactive walkthrough was performed for this planning work.

## Onboarding decision

| Approach                  | Benefit                                               | Cost                                          | Recommendation                                            |
| ------------------------- | ----------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------- |
| Universal wizard          | Consistent reusable profile                           | Delays first value; asks irrelevant questions | No mandatory wizard                                       |
| Independent per-character | Strong contextual fit                                 | Repetition and inconsistent identity          | Only task-specific questions                              |
| Hybrid                    | Shared preferences with character-specific task setup | Needs clear ownership and skip behavior       | Use with progressive disclosure                           |
| Pure conversational       | Warm and adaptable                                    | Slow, hard to edit/validate, more model cost  | Pip delivers prompts; accessible controls capture answers |

Choose hybrid progressive onboarding. “Character-driven” means Pip reacts and frames the question; it does not require speech recognition or an LLM to enter preferences. Every question needs a documented downstream behavior.

## Information policy

| Field                    | When / why                                  | Required? / validation                                                                   |
| ------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Goal                     | Optional first chip, changes opening prompt | No; everyday/work/travel/confidence; default everyday                                    |
| Comfort                  | Optional “Start gently” toggle              | No; affects support, not a level assignment                                              |
| Nickname                 | After first result if saving                | No; 1–40 characters, plain text, editable                                                |
| Support/native language  | When asking for explanation/translation     | No; distinguish native from preferred support language; never infer nationality          |
| Interface language       | System suggestion, editable settings        | No; supported locale allowlist; do not claim translations not built                      |
| Daily time               | At next visit, changes session composition  | No; 3/5/10/15/30 minutes; not unlimited paid voice                                       |
| Interests                | After content proves generic                | No; at most three curated choices initially                                              |
| Correction preference    | After first correction, then settings       | No; default end-of-turn optional chip + end summary; live verbal interruption off        |
| Accessibility            | Always reachable in controls                | Never gated; captions, reduced motion, audio pace, keyboard and text option as available |
| Task-specific role/level | Sterling's existing setup                   | Role required for tailored interview; this is career seniority, not English CEFR         |

Unknown fields stay null, not inferred facts. Do not ask for age/date of birth or detailed employment identity for personalization. Recommend adults as launch audience with clear eligibility; a child audience needs a separate design and legal review.

## First-minute wireframe

```text
Pip's peach world               Quiet “Settings” link
        [ expressive Pip ]
Talk about your day.
[ Talk to Pip ]   3 minutes free · no account needed
Optional: [Everyday] [Work] [Start gently]
Mic note: Audio goes to our voice provider; we don't save recordings.

During call:
        [ Pip listening ]
“Tell me one thing you did today.”
[Need a phrase?]  [Captions]  [Mute]  [End]
```

Target: tap CTA within 10 seconds; meaningful exchange under 60 seconds, not a guarantee of network/permission behavior. First full report follows up to three minutes later. First-minute value can be one successfully understood exchange and useful phrase, not a report that cannot exist yet.

## Screen-by-screen specification

| Screen                   | Content / next action                                                                                          | Navigation and validation                                                                                         | Motion and required alternate states                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Landing / cast           | One primary Talk CTA; visible original cast; Sterling Plus; Bloop/Miso “Coming later”                          | CTA available without scrolling through story; keyboard navigation; don't sell unavailable characters as playable | Existing one-stage scroll choreography; static posters without GPU; reduced motion makes transitions instant                 |
| Optional setup on stage  | Pip: “What would you like to talk about?” chips; “Just my day” default                                         | Skip or Back always; one optional step maximum before mic                                                         | Existing spring-aside stage panel, not modal wizard; selection explained in text                                             |
| Mic permission           | Purpose note before native prompt; visible start action                                                        | Request only after click; no account gate; pending permission is not an error                                     | Still Pip; denied → browser guidance and sample dialogue / later text route; no fake live status                             |
| Connecting               | “Getting Pip ready…” cancel control                                                                            | Prevent duplicate starts with server idempotency; preserve selected goal                                          | Thinking state; timed failure offers explicit retry; show whether allowance was reserved                                     |
| Live talk                | Short prompt, level-appropriate hints, captions, timer, mute, end                                              | Clear speaking/listening status; echo/barge-in behavior tested; all controls ≥44 px                               | Mouth uses played audio; listening eyes; thinking after turn; disconnect preserves partial transcript and says what happened |
| Feedback preparing       | “Picking a useful phrase to practise”                                                                          | End capture and stop tracks before generation; navigating away does not regenerate                                | Calm idle; bounded poll with retry; no invented progress percentage                                                          |
| Result                   | Own sentence, corrected version, short explanation, best sentence; up to three evidence-backed fixes           | If fewer than three errors, show fewer; no filler to satisfy layout; primary “Try this phrase”; secondary save    | Happy only when grounded in a completed task; too-short/noisy state offers retry without score                               |
| Retry (new slice)        | Improved phrase → hide → prompt a different example                                                            | Can reveal hint/skip; mark supported evidence; don't label repeated imitation mastered                            | Listening/speaking states; wrong recognition can be edited; no forced loop                                                   |
| Save / account           | “Keep this phrase for tomorrow.” Google or email code, “Not now”                                               | Verified identity; preserve guest; cancel returns to result; expose recovery and data controls                    | Pip remains present; OAuth pending, denied, timeout and existing-account merge are explicit                                  |
| Paywall                  | Why Plus, price, billing period, trial end, allowance, cancellation and reminder                               | Result remains readable free; annual total alongside monthly equivalent; monthly equally understandable           | No false countdown; unavailable/budget state does not advertise immediate live capacity                                      |
| Checkout return          | “Confirming your plan…”                                                                                        | Poll webhook-derived plan; success URL grants nothing; cancel returns to prior task; support if delayed           | Sterling entrance only after entitlement; no endless spinner                                                                 |
| Sterling setup/call      | Role-specific task; shared language goals, private interview context                                           | Keep existing interview setup; English support distinct from seniority                                            | Existing plum world, calmer movement; locked and unavailable have distinct labels                                            |
| Next visit (future home) | “Try yesterday's phrase in a new situation.” recommended task, free choice                                     | Anonymous same-browser recovery; linked cross-device; no history empty state inventing progress                   | Wave, no guilt about absence; cap reached offers cached review, not dead end                                                 |
| Progress/settings        | Phrases independently reused, tasks completed, optional provisional skill ranges, delete/export/memory control | Skill evidence and dates visible; empty “Your first practice will appear here”; confirmation for deletion         | Quiet presentation, no celebratory motion obscuring results                                                                  |

Global states: layout-shaped loading content, relevant empty message, plain error with safe next action, and usable success. Dialogs trap/restore focus and close with Escape; status updates use polite aria-live, never stream every caption token to screen readers. Captions can pause/replay; meaning never depends on color, sound or motion. At 375, 768 and 1280 px, controls stay reachable and text does not overlap Pip. Test browser zoom, VoiceOver and keyboard manually. Text fallback is a proposed slice, not an existing capability.

## Tone correction and sample dialogue

Current Pip prompt includes jealousy, mock outrage and teasing the learner's choices. That may amuse confident speakers but frighten beginners. Recommend keeping visual mischief and self-directed jokes, asking permission for a cheekier tone, removing possessive/guilt framing and never mocking language errors. No prompt changes in this phase.

Pip: “I'm Pip. What did you do today?”
Learner: “Yesterday I go market.”
Pip: “A market trip! What did you buy?”
Optional chip: “I went to the market yesterday.”
After the call: “You said ‘Yesterday I go market.’ Try ‘Yesterday I went to the market.’ ‘Went’ tells us it happened before today.”
Retry: “Now tell me about a different place you went.”

Do not correct accent or assume “go” was actually spoken if transcription was uncertain. Sterling stays composed, asks one question at a time and gives feedback after the rehearsal; he is a practice interviewer, not an evaluator of employability.

## Animation technology decision

| Option                                | Fit                                                                 | Decision                                                                              |
| ------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Existing SDF/WebGL plus spring engine | Already supports volume, touch, expressions and one shared stage    | Keep; measure performance rather than rewrite                                         |
| SVG/CSS/Motion                        | Excellent for posters, simple expressions and interface transitions | Keep existing SVG/static fallback; no new animation library needed now                |
| Rive                                  | Good authored interactive state machines                            | Reconsider when animator-authored assets replace code-defined bodies; no assets today |
| Lottie                                | Good pre-rendered vector sequences                                  | Not a fit for continuous touch deformation/audio mouth                                |
| GSAP                                  | Rich timeline choreography                                          | Current director already owns transitions; avoid a second scheduler                   |
| Canvas 2D                             | Broad support, simple sprites                                       | Possible fallback only if posters fail user needs                                     |
| Three.js                              | Scene tooling for complex 3D                                        | Extra migration and payload without a demonstrated need                               |

State priority: unavailable/error UI overrides call controls, while body state moves `idle → listening → thinking → speaking → listening`, then `happy → idle` after completion; disconnect returns to idle with an explicit status. Touch is transient expression overlay and cannot mask listening/mute. Use a discriminated union with session/turn IDs to discard stale events. Audio envelope is from actual playback, not model “speaking” text; stop mouth on mute-output/interrupt. No animation tick causes an AI request. Keep one canvas, cap pixel ratio, pause offscreen/hidden, and keep a static accessible poster for low GPU. Reduced motion suppresses travel/wobble without hiding status. Measure frame time and battery on a lower-end phone before committing to new choreography.
