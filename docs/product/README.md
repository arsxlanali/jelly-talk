# Pip: research and product plan

Research date: 21 December 2026. Status: **proposal for review, not a replacement for Scope agreed in AGENTS.md**.
No application features, dependencies, migrations, prices or entitlements were changed during this work.

Implementation update: the engineer selected Google as the primary authentication method. See [Google authentication](../engineering/google-auth.md); the email fallback in the original research remains deferred.

## Executive recommendation

Build the companion that helps adults **use tomorrow what they struggled to say today**. Start with A2–B1 adults who understand everyday English but hesitate to speak. Pip is the inviting everyday companion; Sterling transfers the same learning into a job interview. Retain the existing original jelly worlds and browser voice architecture.

The proposed differentiating loop is **say → notice → retry → recall later → use in a new situation**. A character is the delivery, not proof of educational effectiveness or a defensible moat. Earn differentiation through reliable audio, specific evidence of progress and continuity across sessions. Neither AI conversation nor remembered context is unique in this market.

Protect immediate value: no mandatory profile or placement test before speaking. Offer a goal chip and optional support, then progressively ask questions only when they change the next activity. A brief call cannot establish a validated CEFR level, and a transcript cannot establish pronunciation quality.

The most urgent commercial issue is the existing $59.99 annual plan alongside 30 live minutes/day. At the planning cost of $0.075/minute, full usage costs $67.50 per 30-day month against $5 recognized monthly revenue. The existing test offer can demonstrate payment, but its production allowance needs a separate decision and measurements.

## Reading map

| Document                                                     | Decisions and deliverables                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| [Competitor evidence](../research/competitor-analysis.md)    | Verbi audit, ten competitors, feature matrix, sources, unknowns                                |
| [User and market research](../research/user-research.md)     | Actual review observations, hypotheses, personas, research protocol                            |
| [Learning system](learning-system.md)                        | CEFR guidance, adaptive checks, modes, vocabulary, daily sessions, learner examples            |
| [Onboarding and screens](onboarding-and-ux.md)               | Screen specifications, first-minute journey, forms, accessibility, motion                      |
| [Architecture proposal](../engineering/product-evolution.md) | Repo audit, character configuration, ERD, API/data flows, authentication, AI quality, security |
| [Business model](../business/strategy-and-economics.md)      | Verified price inputs, reproducible scale model, margins, monetization and growth              |
| [Measurement](../business/measurement.md)                    | Event contracts, North Star, experiments and learning evaluation                               |
| [Roadmap](../roadmap/product-evolution.md)                   | Prioritization, phases, effort, release gates and decisions                                    |

Existing architecture, DESIGN.md, ADRs and docs/implementation-plan.md remain the implementation baseline. This pack specifies proposed evolution rather than repeating them. Existing research/character-call-ux.md remains the detailed call interaction reference.

## Evidence standard and limits

**Observed** means repository code or a publicly retrieved page; **vendor claim** means a provider describes a capability, not that we verified its quality; **anecdote** means an individual review; **hypothesis** and **proposal** require validation. Every numerical product target and financial usage distribution in this pack is an assumption unless identified as a retrieved price.

Research used public websites, support pages, Apple/Google listings and indexed community discussions. No authenticated competitor app, paid account, live checkout, controlled audio benchmark or learner interview was performed. Text-accessible listings expose screenshots and demonstrations, but these are not a completed visual or interactive onboarding audit. Do not describe this as hands-on competitive testing. Pricing varies by region, promotion and platform; store SKU lists do not establish which offer any given user receives. Review samples are small, selected by store display and subject to version and selection bias.

Further validation before expanding scope: recruit 8–12 target learners; record consented first-use sessions; have a qualified English teacher review the assessment and feedback; manually inspect competitor onboarding in the target locale. Unavailable evidence is documented rather than inferred.

## Decisions for the engineer

1. Confirm adult A2–B1 hesitant speakers as the first audience, with optional beginner support, rather than all ages and A1–C2 coverage.
2. Approve the linked learning loop and progressive onboarding as the next product experiment, preserving the take-home journey first.
3. Decide whether the first return loop is a saved phrase retry or full vocabulary scheduling. Recommend the retry, then scheduling after evidence of return use.
4. Choose a production pricing/allowance experiment after measuring billable cost. Recommend a bounded monthly voice pool plus cached activities; do not silently change the approved offer. **Decided 21 Dec 2026:** Plus becomes 120 live min/month, up to 15/day, prices unchanged (ADR 0011); measuring billed cost per minute comes next.
5. Confirm Google plus email OTP as recovery options, and verified identity before paid checkout.
6. Approve new schema and auth slices separately after reviewing their plan. This document does not authorize deployments or migrations.
7. Decide launch geography and interface support language based on actual recruitable learners; do not start with worldwide localization.

## Major risks

| Risk                                              | Consequence                                 | Mitigation / gate                                                                  |
| ------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| More modes before a useful repeat visit           | A broad but shallow tutor                   | First ship one correction-to-recall loop; require delayed reuse evidence           |
| Pleasant chat mistaken for progress               | Retention without learning                  | Unseen transfer tasks and 7/30-day checks, evaluated separately from engagement    |
| Speech recognition error treated as learner error | Loss of trust and accent bias               | Confirm uncertain transcript, allow correction, no transcript pronunciation score  |
| Character teasing or possessiveness               | Anxious users feel judged                   | Keep visual mischief; remove guilt and jealousy; tone preference after first value |
| Annual voice liability                            | Negative contribution margin                | Measure billable minutes, monthly pool, atomic reservation and global kill switch  |
| Guest loses paid identity                         | Support and access failure                  | Link verified identity before checkout; recoverable account before billing         |
| Model drift                                       | Incorrect corrections / personality changes | Versioned prompts, teacher-reviewed evaluation set and rollback                    |
| Stale public competitor information               | Wrong differentiation                       | Recheck selected region/platform before pricing and launch decisions               |
