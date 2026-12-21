# Learning methodology, placement and personalization

All algorithms and content below are proposed designs, not validated assessments. Initial audience: adults with A2–B1 speaking needs. Maintain a skill profile, not one authoritative level.

## Pedagogy and evidence

Use a small cycle of comprehensible input, meaningful response, selective corrective feedback, retrieval and transfer. [A review of adult L2 vocabulary training](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/review-of-laboratory-studies-of-adult-second-language-vocabulary-training/18F0A5D1FFC829CE05931B2EEE83124A/share/9612bae4e131a6e3d9d0b0aacac044f5587eb6e0) supports spaced repetitions and retrieval; exact optimal schedules remain unsettled. This does not establish that our product improves speaking. Measure delayed use, not just recognition accuracy or time spent.

The [Council of Europe CEFR resources](https://www.coe.int/en/web/common-european-framework-reference-languages/phonological-competence) provide descriptors for communication, including phonological control. Intelligibility and effective communication should guide feedback; legitimate accent differences are not errors. A conversational model is not a certified examiner. [Microsoft's assessment limitations](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/pronunciation-assessment/characteristics-and-limitations-pronunciation-assessment) also emphasize dependence on transcription quality and human agreement.

Further evidence behind the rules below:

- **Self-rating is noisy:** across 67 studies, self-assessment correlates with measured performance at r ≈ .47 ([Li & Zhang 2021 data](https://sage.figshare.com/collections/A_meta-analysis_of_self-assessment_and_language_performance_in_language_testing_and_assessment/5021492)), so it can easily be a band off. Use it only to pick the first task.
- **Prompting beats recasting for self-repair:** classroom meta-analysis favours prompts (elicitation, metalinguistic cues) over recasts ([Lyster & Saito 2010](https://www.cambridge.org/core/product/4999EE1C8379B2BF026B148EAF373CA1)). Immediate vs delayed timing is unresolved ([Language Teaching 2025](https://www.cambridge.org/core/journals/language-teaching/article/timing-of-corrective-feedback-in-second-language-learning/0E8856852D0183E9DD91EDB4C249E245)), so keep the call fluent and put explicit fixes after it.
- **Anxiety costs performance:** language anxiety correlates with achievement at r ≈ −.36 (105 samples, [Teimouri, Goetze & Plonsky 2019](https://experts.nau.edu/en/publications/second-language-anxiety-and-achievement/)). Correlational, but it argues for private, low-stakes practice and few corrections per call.
- **Shadowing** helps comprehensibility, fluency and prosody, with inconclusive results for individual sounds ([Oxford systematic review 2024](https://ora.ox.ac.uk/objects/uuid:3104cae1-3a6b-400a-b173-de44384238d2)).
- **Short placement is provisional:** real adaptive tests use dozens of items with standard-error stopping rules ([Cambridge](https://www.cambridgeenglish.org/Images/735983-cest-general-adaptive-testing.pdf); EF SET runs ~50 items per skill), so a few in-app tasks support a range, never a level.

Our interpretation: input should usually be understandable with light support, feedback should target high-value errors rather than every deviation, and the learner should attempt the improved phrase without looking before it enters review. Interleave a small number of related contexts only after initial comprehension. Stories and companion effects are engagement hypotheses, not proven learning interventions in this app.

## Proficiency model

| Band | Task guidance, paraphrased                     | Product response                                            |
| ---- | ---------------------------------------------- | ----------------------------------------------------------- |
| A1   | Simple familiar phrases with support           | Model answer, brief choices, slow short turns               |
| A2   | Routine exchanges on familiar situations       | Predictable scenario, one follow-up, optional hints         |
| B1   | Connected descriptions of experience and plans | Ask reasons and follow-ups; gradually remove hints          |
| B2   | Sustain explanations and discuss alternatives  | Less predictable roleplay; focus on clarity and repair      |
| C1   | Flexible nuanced communication                 | Optional advanced tasks; do not claim coverage at launch    |
| C2   | Precise fluent handling of complex nuance      | Insufficient launch calibration; no automatic certification |

Track reading, listening, spoken interaction/fluency, vocabulary, grammar and optionally writing. Pronunciation remains unassessed without consented audio evaluation; writing evidence cannot be inferred from voice transcripts. Vocabulary and grammar are diagnostic subskills, not separate official CEFR certificates. Store `band_low`, `band_high`, `evidence_count`, `last_observed_at`, `task_ids`, `support_used`, `model_version`, and confidence category per dimension. A broad band such as A2–B1 is more honest than “B1, 83%.” Self-report affects the initial task only.

## Lightweight optional placement

Do not require assessment to meet Pip. Offer “Find a comfortable starting point — about 2 minutes” after the first result or when content mismatch is reported. A two-minute check supplies routing evidence, not a seven-skill assessment. Separate optional modules: reading/vocabulary 60–90 s; listening 60–90 s; speaking 60–120 s. Combined 3–5 minutes if all selected. No defensible minimum exists for certifying A1–C2 with this format.

Use a human-reviewed item bank with skill, difficulty band, correct answer, rationale and distractors. No runtime LLM-generated placement questions. Start at self-reported comfort or A2 task; advance one band after two independently correct tasks without hints, step down after two misses or a request for help. Never change difficulty on elapsed time alone. Stop at 4–6 items/module or 2-minute module cap; record uncertainty when the boundary is not bracketed. Reading out the options is a listening accommodation but changes what a reading task measures; record it.

| Example original item                                                                             | Intended evidence            | Score and caveat                                                                  |
| ------------------------------------------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| Image/accessible description of a cup: “Which word names this?” cup / door / train                | Early vocabulary recognition | 1 correct, 0 wrong; description accommodation changes evidence, not learner worth |
| “Mina finishes work at six. She takes the bus home.” When does Mina finish? six / seven / morning | Basic reading                | 1/0; one item cannot establish A1                                                 |
| Audio: “The meeting was at nine, but it is now at ten.” When is it? nine / ten / eleven           | Routine listening            | 1/0; replayed response retained but marked supported                              |
| “Yesterday I ___ to the market.” went / go / going                                                | Past-tense recognition       | 1/0; no assumed spontaneous speaking mastery                                      |
| “The cafe was crowded, so we ordered food to take away.” Why did they not stay?                   | Reading inference            | Accept lack of space/crowding; not a trick vocabulary test                        |
| Pip: “Tell me about a plan that changed. What happened next?”                                     | Connected speaking / repair  | Teacher rubric below; optional, noise may invalidate                              |

For objective tasks, accumulate correct/valid count per band and skill with a Beta(1,1) prior: estimated task accuracy `(correct+1)/(valid+2)`. This estimates performance on sampled tasks, **not probability of being a CEFR level**. With 3/4 correct, estimate is 4/6 = .67 with low evidence. Suggested routing: use highest band with two independent supported-success observations and no contrary pattern, otherwise retain a range spanning neighboring bands. These thresholds are product heuristics to calibrate against teacher ratings; do not call this computerized adaptive testing or fit IRT without a calibrated bank.

Speaking rubric: task achieved (0–2), comprehensibility (0–2), connected response (0–2), lexical/grammatical range appropriate to task (0–2). Teacher-anchor examples establish routing; LLM suggests a label and supporting utterance spans. No rigid sum-to-CEFR conversion. Mark short, noisy or mismatched transcripts “not enough evidence”; let users edit recognition errors before feedback. Exclude hint-assisted responses from independent mastery evidence. Skip produces “starting gently,” not A1. Advanced users can immediately ask for harder tasks; beginners get a model phrase rather than repeated failure.

Example profiles: Sana reads B1–B2 but speaks A2–B1 with low-confidence listening A2; schedule supported dialogue plus spoken retry. Diego reads B2 and speaks B1–B2, recognizes “reschedule” but cannot produce it; schedule unfamiliar workplace transfer. Neither gets an overall proficiency badge. Update estimates only after multiple tasks over multiple days, preserve contradictory evidence, and offer a recheck. Proposed update: revise at weekly summary after three independent observations per skill; do not demote after one bad microphone session.

## One engine across modes

```mermaid
flowchart LR
  Evidence[Task evidence + support used] --> Rules[Select due item and goal]
  Rules --> Content[Reviewed content or bounded generation]
  Content --> Activity[Listen / read / respond]
  Activity --> Evidence
  Evidence --> Review[Schedule retrieval]
  Review --> Rules
```

Example: the learner cannot produce “reschedule.” Pip explains “move a meeting to a different time,” models it, asks for an immediate attempt, then schedules it. Later a short message asks what a rescheduled appointment means; a dialogue uses it; a new roleplay requires asking a colleague to move a call. Recognition and production scores remain separate. Hearing a word repeatedly is exposure, not mastery.

Store vocabulary by lemma plus meaning/sense and locale; phrase chunks can be items. States: new, recognizing, producing, due, lapsed; “mastered” is provisional after three independent productive successes across days/contexts. A word understood but not used has high recognition evidence and low production evidence, not a contradictory single score.

Initial deterministic schedule: incorrect → explain and retry once, next due tomorrow; hinted → tomorrow; independent correct → intervals 1, 3, 7, 14, 30 days; lapse → next day. Never count same-session imitation as delayed recall. Cap at five reviews/session; prioritize overdue items tied to chosen goal, rotate contexts, allow snooze. These intervals are heuristics, not scientific optimum. Consider a maintained FSRS implementation only when review volume justifies it and historical outcome data can calibrate it.

AI generates natural context and proposes error categories (tense/agreement/word choice/word order/communication repair), correction and evidence spans. Code controls due dates, quotas, selection, entitlements, caching, answer keys, repetition caps and confidence bookkeeping. Do not use model calls to choose a date or count fillers. Do not turn optional stylistic alternatives into errors. Where evidence is ambiguous, ask or abstain.

## Modes and coherent progression

| Mode              | Learner objective                               | Interaction and feedback                                                                                                                                                                          | Phase                                    |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Free conversation | Communicate an experience                       | Voice first, text alternative later; one optional inline suggestion, end summary and retry                                                                                                        | Existing core; improve retry first       |
| Guided roleplay   | Complete a real communication goal              | Restaurant: order meal and clarify allergy; hotel: confirm booking; interview: give a concrete example; workplace: negotiate a new meeting time. Evaluate goal completion and one language repair | Sterling existing; one Pip scenario next |
| Reading           | Understand meaning and reuse a phrase           | 60–120 word reviewed text, tap word for sense/example/audio, main-idea question and one inference; optional ordering or summary; follow with spoken use                                           | Phase 2                                  |
| Listening         | Understand exchange without relying on captions | 30–60 s two-voice clip, gist question first, replay sentence, then subtitles/hint, speaker identification or missing word; follow with a reply                                                    | Phase 3                                  |
| Interactive story | Make a meaningful decision using English        | Two or three branches rejoining at a fixed ending; recurring cast, constrained learning objectives                                                                                                | Phase 3 after listening                  |
| Vocabulary        | Recall useful meanings and produce phrases      | Contextual recall and delayed transfer, separate recognition/production                                                                                                                           | Phase 2                                  |
| Pronunciation     | Be understood and repair breakdowns             | Model audio, shadowing, voluntary repeat; audio-based assessment later                                                                                                                            | Shadowing Phase 2; scoring deferred      |

The “doctor” roleplay teaches appointment/communication language, never diagnoses. Salary negotiation practises clarification, not financial advice. Reading answer keys require educator review; generated explanations must cite the text span. Listening dialogue adaptation chooses a reviewed level variant and two due phrases; do not generate a bespoke multi-voice performance on every page load.

Two-character example: Pip: “Our call is at nine.” Miso: “Could we reschedule it for ten?” Pip: “Ten works.” Ask “What time will they talk?” before revealing subtitles. Optional later “Join them” pauses playback and starts a single bounded learner response; do not launch simultaneous autonomous agents. Interrupt/help pauses audio and explains the current sentence; resume at its start.

## Daily sessions (proposed, not all-live minutes)

| Available time | Session                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------- |
| 3 min          | 20 s greeting/recall, 2 min purposeful chat, 40 s correction and retry                    |
| 5 min          | 1 min review, 3 min chat/roleplay, 1 min retry/next task                                  |
| 10 min         | 2 min review, 2 min input, 4 min response practice, 2 min feedback/retrieval              |
| 15 min         | 2 min review, 3 min dialogue, 2 min comprehension, 6 min roleplay, 2 min summary          |
| 30 min         | Two 10-min learning cycles, 5-min reading, 3-min review, 2-min reflection; optional break |

Home presents one recommended next task with “Choose something else,” not seven equally weighted tabs. Respect time choice without padding the session. Every activity can end early and preserve evidence. Encourage a weekly practice goal; streaks are optional, no penalty or guilty character reaction. Achievements recognize unhinted reuse and completed communication goals. Collections and cosmetics are later rewards; no loss of paid progress for missing a day.

## Two learners through day, week and month (illustrative, not predictions)

| Stage    | Sana, beginner speaking (A1–A2 support needed)                                                                                                                                                                                                        | Diego, intermediate (B1 speaking, stronger reading)                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Day 1    | Chooses “Start gently.” Pip asks what she ate; shows “I had…” when requested. Sana says “I eat rice yesterday.” Pip understands; result offers “I ate rice yesterday.” She retries, saves one phrase and optionally links email. No level certificate | Chooses work. Describes a meeting change; Pip offers “Could we reschedule?” Result links his sentence to that alternative. Diego retries without looking and elects a more challenging next task                    |
| Days 2–3 | Recognizes “ate” in a short message, then describes a different meal; can ask for translation. Recognition is logged separately from hinted speaking                                                                                                  | Recalls “reschedule” in an unseen colleague scenario, then listens to a scheduling exchange with subtitles initially off                                                                                            |
| Week 1   | Three short sessions plus reviews; teacher/sample task checks whether past event language transfers. If still difficult, shorten turns rather than lower a public score                                                                               | Sterling rehearses an interview if relevant; shared language targets carry across with permission, private employer context does not. Weekly view shows independent phrase reuse and remaining uncertainty          |
| Month 1  | New everyday task asks about a weekend with fewer hints. Report compares task evidence and support use; no guaranteed level jump. Lapsed phrases reappear kindly                                                                                      | Unseen workplace roleplay checks delayed recall and clarity; advanced vocabulary is added only when task demands it. Compare blinded pre/post rubric, not model self-praise; choose next goal or pause subscription |
