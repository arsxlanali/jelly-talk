# Product evolution roadmap and approval boundaries

This proposal does not supersede the take-home scope or [existing delivery plan](../implementation-plan.md). Finish the current polished journey and submission before broadening. Effort below is incremental engineering time for one engineer, includes testing and excludes external educator/artist/provider waiting time. It is an estimate, not a 72-hour commitment.

## Prioritization

H/M/L are qualitative judgments, not fabricated RICE scores. Ongoing AI cost and maintenance are evaluated separately from build effort.

| Feature                           | User/learning value   | Distinction / revenue | Build / AI cost / maintenance | Decision and dependency                                |
| --------------------------------- | --------------------- | --------------------- | ----------------------------- | ------------------------------------------------------ |
| Reliable voice/feedback/recovery  | H                     | M/H                   | M/H/M                         | Must finish existing journey                           |
| Test checkout and verified unlock | H commercially        | M/H                   | Existing + verification/L/M   | MVP; money is not a late phase                         |
| Verified save/recovery            | H                     | M/H                   | M/L/M                         | Before production payment; OAuth merge tests           |
| One correction retry              | H                     | M/M                   | S–M/L/L                       | First learning slice after core; evidence schema       |
| Daily phrase recall               | H                     | H/M                   | M/L/M                         | Phase 2 after return-use evidence                      |
| Full upfront assessment           | L for first value     | L/L                   | H/L/H                         | Reject mandatory test; optional skill checks later     |
| Reading tied to own phrase        | M–H                   | M/M                   | M/L/M                         | Phase 2, reviewed content and evidence                 |
| Two-character listening           | M–H                   | H/M                   | H/M/H                         | Phase 3, validated scripts/audio pipeline              |
| Interactive story branches        | M                     | M/M                   | H/M/H                         | Phase 3 only after repeat listening use                |
| Phoneme scores                    | Uncertain             | M/M                   | H/M/H                         | Defer; audio consent, accent evaluation                |
| More characters                   | Uncertain             | M/M                   | H/M/H                         | Playable only after distinct task demand               |
| Streaks/cosmetics/collections     | L learning            | L/M                   | M/L/M                         | Optional later; no guilt or loss mechanics             |
| Family/regional plans             | Uncertain             | M/H                   | H/M/H                         | After economics, geography and support are known       |
| Multi-agent tutoring              | No demonstrated value | L/L                   | H/H/H                         | Reject; scripted dialogue and one orchestrator suffice |

## Phases with release criteria

| Phase                                   | Objective and bounded features                                                                                            | Technical work / dependencies                                                                          | Effort                                                         | Acceptance / metrics / release gate                                                                                                                                       | Main risk                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 0 Research/validation                   | This desk plan, decision review, 8–12 learner sessions, teacher audit, competitor hands-on checks                         | Consent, recruitment, current app baseline                                                             | 2–4 engineering days plus recruitment                          | Evidence ledger complete; audience/offer selected; unaided first-use observations captured                                                                                | Hypotheses mistaken for findings                |
| 1 Core MVP and monetization             | Pip call, grounded result, Stripe test unlock Sterling, trustworthy state/error paths; verified save before real paid use | Existing provider/DAL/guards; auth linking/merge; one retry if time permits after submission readiness | 2–4 days audit/polish; 3–5 days durable auth + retry extension | Main journey in Chrome/Safari mobile/desktop, signed webhook/replay tests, RLS ownership, cap budget and cancel tests; first exchange <60s target; no public false claims | Spending time on expansion instead of finishing |
| 2 Personalized learning                 | One due phrase, guided next task, optional skill check, small reviewed reading set, progress evidence                     | Learning events/items/estimates, deterministic scheduler, bounded memory, local RLS tests              | 7–12 days + educator review                                    | Delayed retrieval stored once, hint use affects evidence, user can inspect/delete memory; pilot delayed task outcomes and D7 measured                                     | Noise classified as mastery                     |
| 3 Character experiences                 | Cached two-voice listening, optional join, one compact branching episode, Miso if proven task need                        | Content pipeline, fixed voices/timing, editorial publish gate, cancellation-safe jobs                  | 10–15 days + audio/content production                          | Gist task before captions, sentence replay, correct active mouth, no double playback; transfer and completion outperform same-cost simple mode or remain experimental     | Cost/novelty without educational benefit        |
| 4 Retention and commercial optimization | Production allowance/price experiment, ethical weekly goals, referral pilot                                               | Verified reminder/cancel flows, reconciled cost dashboard, cohort billing metrics                      | 5–8 days                                                       | Positive observed contribution including free/trial use; billing comprehension; settled conversion and D30 paid retention measured                                        | Vanity conversion hiding refunds/churn          |
| 5 Scale/expand                          | Tune concurrency, shared content delivery, more goals/locales only with demand                                            | Load tests, job leases, partition/compute choices from metrics, support and provider capacity          | 2–4 weeks per justified expansion                              | Budget cap under concurrent requests; provider capacity agreed; deletion/export operational; SLOs and support load fit margin                                             | Scaling a product with no repeat value          |

Monetization is present in Phase 1; Phase 4 optimizes it. Security, analytics, privacy and accessibility are part of every phase, not a final pass. Stage release behind flags when user-visible behavior changes; no generic feature platform needed for the assignment.

## Smallest distinctive experience

Adult opens Pip without login → completes a short purposeful exchange → sees a grounded correction → tries it without reading → can save it → next visit uses it in a new situation. Existing test checkout unlocks Sterling with the same language target where relevant. Do not add a reading catalogue, story map or seven-skill assessment to prove this loop. If the assignment deadline is near, complete/test the existing call-result-payment journey first and show the repeat loop as the concrete next step.

## Next slices to propose (not implement yet)

1. **Baseline verification and truthful claims:** inspect current source/UI versus paid promises, test mic/feedback/Stripe/caps and list blockers. Files: existing call/result/paywall, e2e and docs. No new features. Acceptance: reproducible baseline and explicit gaps.
2. **Recoverable identity:** server auth/link/merge services + profile DAL, callback route, save panel, additive intent/profile migration. Test new identity, existing account, two-user ownership, canceled callback, replay, quota preservation and subscription conflict.
3. **One grounded retry:** shared zod task/evidence schema, feature retry controls, server evidence service, additive migration. Tests distinguish hint/repeat/unseen use and duplicate submission; browser result→retry→save.
4. **One next-day task:** scheduler + small reviewed task fixtures, next-task route, return view. Test timezones, 24-hour delay, overdue ordering, lapses and replay safety.

For each slice provide exact files, data changes, test commands and rollback, then wait for engineer approval under AGENTS.md. No implementation follows automatically from this research pack.

## Implementation decisions still open

The [executive decision list](../product/README.md#decisions-for-the-engineer) is the single review list. Approving it should produce an ADR or explicit Scope agreed edit before changing production behavior. In particular, keep proposed prices, age targeting, assessment claims and voice allowance out of product copy until approved and verified.

## Coverage of the requested research

| Request area                                                       | Home                                                        |
| ------------------------------------------------------------------ | ----------------------------------------------------------- |
| 1 competitor market research                                       | research/competitor-analysis.md; unknowns explicitly listed |
| 2 vision / advantage                                               | product/README.md and user-research.md                      |
| 3 onboarding / 10 UX                                               | product/onboarding-and-ux.md                                |
| 4 placement / 7 modes / 8 engine / 9 daily experience              | product/learning-system.md                                  |
| 5 guests / 6 character architecture / 11 AI / 12 DB / 15 readiness | engineering/product-evolution.md                            |
| 13 business and scale economics                                    | business/strategy-and-economics.md                          |
| 14 analytics                                                       | business/measurement.md                                     |
| 16 priorities / 17 docs / 18 presentation                          | this roadmap and product/README.md                          |

The pack is ready for review; primary learner research, authenticated competitor testing and live technical benchmarks remain explicit validation tasks, not claimed completed work.
