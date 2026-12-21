# Measurement and experiments

Proposed tracking contract; verify actual instrumentation rather than assuming architecture text means events are shipped. Event names extend the existing snake_case funnel. Metrics below are hypotheses/definitions, not reported product performance.

## North Star and operational definitions

North Star: **weekly learners who independently reuse a previously practised phrase in a different communication task after at least 24 hours**. Count each learner once/week. Must include valid evidence, no reveal/hint, and a different context; an LLM assessment is provisional and sample-audited by educators. Display the denominator and missing-data fraction. This measures a concrete retention/transfer behavior, not comprehensive fluency. Keep first exchange and repeat practice as leading indicators when cohorts are too new for delayed evidence.

| Metric                       | Definition                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| First meaningful interaction | Learner gives a relevant reply and Pip responds appropriately; measured from landing and CTA separately                  |
| Time to first value          | Median/p75 wall time to first meaningful interaction; also report permission wait separately, include failure rate       |
| Onboarding completion        | Selected optional setup completion / setup shown; skipped users are a valid path                                         |
| Placement completion         | Finished optional module / module started; separate per skill, skipped and invalid audio                                 |
| First lesson completion      | Valid completed core task / first task started; record partial and quit                                                  |
| Guest-to-account             | Verified persistent identity / guest users who completed first value, within seven days                                  |
| DAU/MAU                      | Unique server-verified identities completing a meaningful learning action per UTC day/rolling 30 days; visitors separate |
| D1/D7/D30 retention          | Activated cohort with meaningful action on exact following day 1/7/30; separately show rolling return windows            |
| Completion                   | Task completed / task started by mode/level, include errors and unsupported audio                                        |
| Vocabulary recall            | Correct unhinted delayed attempts / valid delayed attempts, recognition and production separate                          |
| Listening improvement        | Matched unseen audio task pre/post accuracy, replay/subtitle use recorded                                                |
| Speaking participation       | Valid learner speech seconds/active call duration and turns; not confidence or pronunciation grade                       |
| Skill progression            | Blinded rubric change on matched unseen tasks, with uncertainty/support use; no automatic CEFR graduation                |
| Free-to-paid                 | Settled first paid invoice / activated free cohort, within 30 days; trials and refunded charges reported separately      |
| Churn                        | Paid subscribers lost / paid subscribers at start of period; monthly vs annual cohorts separate                          |
| AI cost/active learner       | Reconciled provider cost + outstanding reserved liability / active learner; also per completed task and failed task      |

## Event contract

All events: event_id (dedupe UUID), schema_version, timestamp, pseudonymous server identity, session/task opaque identifier, environment and experiment assignment. No email, free-text goals, transcript, job ad, raw audio, exact location, OAuth details or payment identifiers. Keep IDs only when needed for joins; access-restrict export. Aggregate coarse source/campaign allowlist, not arbitrary query strings/referrers. Analytics consent follows applicable region requirements; no replay on calls or payments.

| Event                                                               | Trigger / owner                                           | Allowed properties                                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| landing_viewed                                                      | First render / client                                     | coarse campaign, viewport bucket                                                   |
| onboarding_started / onboarding_completed / onboarding_skipped      | Optional panel action / client                            | step_id, goal_enum, elapsed_ms                                                     |
| mic_permission_resolved                                             | Browser promise settles / client                          | granted/denied/unavailable, elapsed_ms                                             |
| call_started                                                        | Provider ready / client, correlated to server reservation | character, activity_kind, anonymous, experiment                                    |
| first_exchange_completed                                            | Valid turn pair / server-evaluated or client-provisional  | elapsed_ms, validity_source                                                        |
| call_ended                                                          | End / client and reconciled server                        | seconds, end_reason, character; dedupe by session                                  |
| feedback_ready                                                      | Stored result / server                                    | status, fixes_count, latency_ms, schema_version                                    |
| result_viewed                                                       | First result visible / client                             | report_status, tier                                                                |
| phrase_retry_completed                                              | Evidence committed / server                               | item_id, hinted, outcome, context_id                                               |
| assessment_started / assessment_completed                           | Module start / committed completion                       | skill, count, support_used, confidence_category                                    |
| lesson_started / lesson_completed                                   | Task lifecycle                                            | mode, content_version, duration, outcome                                           |
| review_completed                                                    | Evidence committed / server                               | delay_bucket, recognition_or_production, hinted, outcome                           |
| account_link_started / account_link_completed / account_link_failed | Auth intent/callback / server                             | method, existing_account, safe_error_class                                         |
| paywall_viewed                                                      | Paywall visible / client                                  | source result/locked_character/daily_cap, offer_version                            |
| checkout_started                                                    | Checkout session created / server                         | offer_version, monthly/yearly                                                      |
| trial_started / checkout_completed                                  | Verified subscription transition / server                 | plan, trial, offer_version; not proof of collected revenue                         |
| payment_settled                                                     | Verified successful paid invoice / server                 | currency, normalized_amount, renewal, trial_conversion                             |
| subscription_cancelled                                              | Provider-confirmed cancellation / server                  | effective_or_scheduled, cohort                                                     |
| character_unlocked                                                  | UI observes entitlement / client                          | character, plan                                                                    |
| daily_cap_hit / budget_denied                                       | Reservation refused / server                              | tier, guard_kind                                                                   |
| ai_request_finished                                                 | Internal usage ledger, not raw product analytics          | provider/model/version, token modalities, ms, estimated/measured cost, safe status |

## Experiments and release gates

| Question                              | Design                                                                                 | Primary outcome / guardrail                                                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Does setup help?                      | Randomized optional goal chip vs immediate everyday prompt; stable assignment by guest | Valid first exchange and relevant-task rating; first-value p75 and abandonment                                |
| Does character improve participation? | Same task with expressive Pip vs static Pip; preserve information and latency          | Learner speaking participation + second-day return; anxiety/childishness interviews                           |
| When to correct?                      | Optional end-of-turn chip vs end-only feedback                                         | Unhinted next-task transfer; interruptions and user-reported flow; no compulsory correction                   |
| Does recall loop teach?               | Same exposure/time with reread vs delayed recall activity                              | Blinded 7-day unseen production; report attrition and confidence intervals                                    |
| Will learners pay?                    | Approved bounded pool/price variants, transparent allowance and actual checkout        | Settled conversion, 30-day paid retention, contribution after free/trial costs; refunds and quota frustration |

Begin with moderated qualitative tests; do not run underpowered A/B tests and declare winners. Predefine one primary metric, minimum detectable effect, cohort window and stopping rule; calculate sample size from observed baseline. No repeated significance peeking. Segment first-language/starting ability where consented and adequately sampled, but don't identify individuals in tiny segments. Avoid withholding essential accessibility or basic comprehension support. Performance gates: measure p50/p95 speech response and feedback completion on mobile networks, plus failures; do not hide latency with long animations.
