# User evidence, hypotheses and validation

This is desk research, not completed primary UX research. No fictional persona quotation is presented as testimony.

## Observations from real feedback

| Source and date                                                                                                                                  | Observation (paraphrase)                                                                                             | Interpretation to test                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [Verbi Google reviews](https://play.google.com/store/apps/details?id=com.vocably.app), 14 Nov / 29 Oct 2026                                      | Two displayed reviewers report restarting lessons and losing progress                                                | Recovery may matter more than adding activity types                                                      |
| [Praktika Google reviews](https://play.google.com/store/apps/details?id=ai.praktika.android), Haleigh M, 25 Sep 2025                             | A reviewer reports unstable or unexpected tutor voices and inadequate trial time to judge benefit                    | Voice consistency is part of character trust; trial should demonstrate an outcome                        |
| Same listing, SunshineSeelove Simmer, 29 Oct 2025                                                                                                | A reviewer objects to paid/limited translation support as a beginner                                                 | Essential comprehension scaffolds should remain free                                                     |
| Same listing, Adam, 16 Dec 2026                                                                                                                  | Reviewer likes conversation but reports correction interrupting flow and poor-mic recognition driving forced repeats | Offer deferred feedback and uncertain-transcript correction; never force repeated speech as punishment   |
| [Praktika community dashboard request](https://www.reddit.com/r/PraktikaApp/comments/1wtyqjv/love_praktika_need_a_central_dashboard/)            | Indexed post requests a central feedback dashboard                                                                   | Candidate need for a consolidated learning record; full page retrieval failed, lower-confidence evidence |
| [Praktika community onboarding feedback](https://www.reddit.com/r/PraktikaApp/comments/1y60yht/what_kind_of_feedback_have_you_given_to_enhance/) | Indexed post appreciates asking the tutor to simplify a lesson                                                       | A conversational “simpler please” control may outperform extra setup questions; index-only evidence      |

Evidence on character companions, for the character design: a Harvard Business School study of 1,200 goodbye messages across six companion apps found ~37% used guilt, fear of missing out or restraint to keep users talking ([De Freitas et al. 2025](https://arxiv.org/abs/2508.19258v3)); regulators have since acted on companion apps ([FTC orders, Sept 2025](https://www.technologyreview.com/2025/09/16/1123614/the-looming-crackdown-on-ai-companionship/)). Users value being remembered but want control over it, and no controlled study ties memory to retention ([arXiv 2504.12943](https://arxiv.org/pdf/2504.12943)). Pip may tease the situation; it never guilt-trips an exit, and anything it remembers is visible to the learner.

No prevalence or causal inference follows from these examples. Store sorting, authenticity and affiliate/community promotion are uncontrolled. Keep vendor testimonials separate from independent reviews. Independent directories appeared in searches but were excluded from feature/pricing conclusions because their claims conflicted with current primary pages.

## First audience and jobs to be done (hypotheses)

**Primary: hesitant everyday speaker.** Adult, approximately A2–B1 speaking, stronger reading, five minutes available, wants to answer coworkers without mentally translating. Uses a course app already. Success: can produce a useful phrase unprompted in a new situation next week. Constraint: embarrassment, shared rooms, modest connection and cost sensitivity.

**Secondary: interview rehearsing professional.** Adult, B1–B2, concrete interview deadline. Wants clear relevant answers and feedback on English rather than unsupported hiring predictions. Sterling's existing role-specific setup is a good wedge. Success: communicate an example clearly in an unseen follow-up, not receive an inflated interview score.

**Supported but not launch promise: true beginner.** Needs examples, translations and short turns; open-ended banter can overwhelm. Offer guided phrases and optional listening before speaking; do not sell complete A1 education before adequate scaffolding exists. C1/C2 nuance and children require separate research and evaluation.

## Research protocol

Recruit 8–12 adults across A2/B1/B2 self-report, at least three low-confidence speakers, varied first languages and microphones. This is qualitative recruitment, not a representative effectiveness study. Invite both people who abandoned AI tutors and current paying users. Recruit through language teachers and communities with moderator consent.

45-minute session: consent and recent real situation (5 min); unaided landing and first call (10); review/retry and ask what helped (10); next-day concept and paywall comprehension (10); comparison with current practice and interview (10). Avoid teaching the UI. Record task completion, requests for help, speech start, hesitations and words participants use for value. No raw recordings retained without separate explicit research consent and expiry.

Questions: “Tell me about the last time English stopped you doing something”; “Show me how you currently practise”; “What do you think this correction is based on?”; “What will happen after the trial?”; “Which one phrase would you actually use tomorrow?” Ask willingness to pay only after a successful task; hypothetical yes answers are weak evidence.

Provisional gates: 8/10 start an exchange without facilitator help; median first meaningful response under 60 seconds excluding OS permission deliberation (also report wall time); 8/10 understand the correction and next charge; zero unconsented recording or forced identity before value. Failure means simplify or fix support, not add rewards.

Then run a 14-day pilot with 20–30 learners and teacher-scored unseen pre/post scenarios. Follow 7- and 30-day retention separately. Use matched difficulty, blinded scoring and a comparison practice condition before any causal improvement claim. Larger study size requires power analysis from pilot variance; do not infer efficacy from session volume.

## Hypothesis ledger

| Hypothesis                                   | Falsifier                                                                       | Next test                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Jelly companion reduces speaking anxiety     | Users describe it as childish or mocking; no more speech than neutral interface | Same task, character vs low-motion neutral control                         |
| Reusing own corrections creates return value | Learners ignore retries or cannot transfer after a week                         | Next-day phrase task, delayed unseen roleplay                              |
| Hybrid onboarding beats a profile wizard     | Fewer completed first exchanges or no improvement in suitable prompts           | Optional goal vs no-question first call                                    |
| Sterling justifies payment                   | Paid interest disappears when no interview deadline exists                      | Recruit deadline-driven users; measure activated trial to paid, not clicks |
| Adult playful tone works globally            | Misunderstood jokes or guilt language cause discomfort                          | Tone interviews across first languages; start warm and plain               |
