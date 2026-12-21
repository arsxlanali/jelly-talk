# Engineering proposal: evolve the existing application

Status: design, not implementation or migration authorization. [Current architecture](../architecture.md) remains the baseline; [DESIGN.md](../../DESIGN.md) owns appearance. Source files, not the older implementation checklist, determine what exists. Live deployment and provider behavior were not verified in this planning session.

## Repository audit

| Concern         | Observed code                                                                                                        | Implication                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Stack           | package.json: Next 16.5.3, React 19.3.1, strict TS conventions, Tailwind 4, zod, Supabase, Stripe, Vitest/Playwright | No framework migration; consult installed Next docs before implementation                                          |
| Character truth | features/characters/cast.ts, palette.ts; server/services/character-prompts.ts                                        | Original Pip/Sterling/Bloop/Miso; separate browser appearance from server instructions                             |
| Rendering       | jelly brain, SDF shader/renderer, StageDirector; ADRs 0006–0008                                                      | Existing WebGL material and spring choreography supersede early SVG-only plan                                      |
| Voice           | VoiceProvider, Gemini WebSocket/protocol, PCM capture/player, use-live-call                                          | Keep provider boundary and direct audio path; assess actual mobile behavior before changing providers              |
| Identity        | server/services/visitor.ts uses Supabase SSR cookies and anonymous sign-in                                           | Google, durable recovery and merge are planned; checkout email alone must not be treated as account linking        |
| Billing         | plans.ts, checkout.ts, webhook services, subscriptions DAL                                                           | Existing 7-day test trial; webhook-derived access; checkout currently ties subscription metadata to anonymous UUID |
| Feedback        | schema, finish claim, model validation, result panels                                                                | Reuse stored result; new evidence/retry layer should extend, not duplicate generation                              |
| Guards          | usage migration, reservation service, ip_daily/spend_daily                                                           | Preserve atomic reservation; reconcile estimated and actual costs                                                  |
| Memory          | character-prompts.ts and sessions lookup for last Sterling interview                                                 | Narrow existing memory; no general cross-character learner engine yet                                              |
| Analytics       | Architecture describes PostHog, package manifest has no PostHog dependency                                           | Event instrumentation/dashboard must be verified/implemented, not assumed complete                                 |
| Docs drift      | architecture diagram still labels SVG; implementation plan is early checklist                                        | Don't overwrite historical decisions; new proposal explicitly distinguishes code from intent                       |

## Character configuration (illustrative TypeScript, not product code)

```ts
type CharacterDefinition = {
  id: string;
  version: number;
  appearanceKey: string;
  personaKey: string; // server lookup, never user-authored instructions
  voiceKey: string;
  capabilities: readonly ("conversation" | "roleplay" | "listening")[];
  setup: readonly {
    key: string;
    kind: "single_choice" | "short_text";
    required: boolean;
    choices?: readonly string[];
    maxLength?: number;
  }[];
  memoryScope: "learning_only" | "learning_and_private_task";
};
const examples: readonly CharacterDefinition[] = [
  {
    id: "pip",
    version: 1,
    appearanceKey: "pip",
    personaKey: "pip",
    voiceKey: "pip",
    capabilities: ["conversation"],
    setup: [
      { key: "goal", kind: "single_choice", required: false, choices: ["everyday", "work", "confidence"] },
    ],
    memoryScope: "learning_only",
  },
  {
    id: "miso",
    version: 1,
    appearanceKey: "miso",
    personaKey: "miso",
    voiceKey: "miso",
    capabilities: ["roleplay", "listening"],
    setup: [
      {
        key: "situation",
        kind: "single_choice",
        required: false,
        choices: ["hotel", "directions", "restaurant"],
      },
    ],
    memoryScope: "learning_and_private_task",
  },
];
```

Miso is a hypothetical future playable character, currently visible but not callable. Extend existing CastId rather than replacing its typed registry with unrestricted strings. In implementation, zod discriminated schemas validate each capability/setup field and server registry exhaustiveness; metadata selects reusable accessible controls. Avoid a full form-builder DSL until Pip and Sterling demonstrate duplicated setup behavior. Personality text and provider voice mapping remain server-owned, versioned and evaluated; adding a character still requires original art/voice QA, not merely adding config.

Shared context: English language targets, explicit goal, support preferences, due phrases, skill evidence and completion summaries. Private context: employer/job ad, travel itinerary, character-specific story state and conversational disclosures. Memory is optional, inspectable, editable and deletable. A shared learning item can carry an explicit example without copying private transcript/employer data to another character. Never invent personal history or imply the companion has feelings/needs. Different methodologies are capability policies, not separate authentication, billing or analytics implementations.

## Data model and relationships

Phase 1 keeps existing sessions, usage/subscription/guard tables. First new durable identity/profile fields and retry evidence should be additive. Phase 2 adds normalized records only for independently queried state; do not introduce every noun as a table.

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : has
  AUTH_USERS ||--o{ SESSIONS : owns
  AUTH_USERS ||--o{ CHARACTER_PROFILES : configures
  AUTH_USERS ||--o{ SKILL_ESTIMATES : estimates
  AUTH_USERS ||--o{ LEARNER_ITEMS : reviews
  AUTH_USERS ||--o| SUBSCRIPTIONS : subscribes
  AUTH_USERS ||--o{ USAGE_DAILY : consumes
  SESSIONS ||--o{ LEARNING_EVENTS : supplies
  CONTENT ||--o{ LEARNING_EVENTS : tests
  CONTENT ||--o{ SESSIONS : supports
  ITEMS ||--o{ LEARNER_ITEMS : tracked_by
  LEARNER_ITEMS ||--o{ LEARNING_EVENTS : evidenced_by
  SESSIONS ||--o{ AI_USAGE : costs
```

| Entity / phase                                  | Responsibility, important constraints / index                                                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| auth.users / existing                           | Supabase anonymous and permanent identity; auth.identities managed by Supabase, no custom password/account table                                                                                              |
| profiles / proposal                             | user_id PK, nickname, locale, support_language, timezone, versioned bounded preferences JSON, consent timestamps; user-owned RLS                                                                              |
| sessions / existing extension                   | Retain transcript/feedback/interview; add activity_kind, content_id nullable, schema/prompt versions. Existing `(user_id, started_at desc)` supports history                                                  |
| character_profiles / Phase 2                    | `(user_id, character_id)` PK; bounded preferences and private task summary JSON; FK to user, checked character IDs; not a separate user                                                                       |
| learning_events / Phase 2                       | Immutable evidence: user, session, task/item, skill, result, hint/replay flags, source span, version, timestamp; unique `(session_id, task_instance_id, attempt_id)`; index `(user_id, occurred_at desc)`     |
| skill_estimates / Phase 2                       | `(user_id, language, skill)` PK; bounds, evidence count, confidence, recomputed timestamp/version; cannot update from client-supplied scores                                                                  |
| content / Phase 2–3                             | Published immutable version, language, difficulty, objectives, structured tasks, answer/evidence key, dialogue participants; separate draft/reviewed/published status; index `(language, mode, band, status)` |
| items / Phase 2                                 | Language + lemma/phrase + sense key unique; reviewed meaning/examples; keep arbitrary strings bounded                                                                                                         |
| learner_items / Phase 2                         | `(user_id, item_id)` PK; separate recognition/production counters, schedule step, due_at, last evidence ID; index `(user_id, due_at)`                                                                         |
| ai_usage / before production growth             | Reservation ID, session/job, provider/model, token modalities, measured/estimated cost, status, request key; unique provider request key where available; index `(created_at, provider)` and session FK       |
| usage_daily / existing                          | PK `(user_id, day)`, atomic charged seconds; learning timezone never bypasses UTC billing quota                                                                                                               |
| subscriptions / existing                        | One entitlement row/user; unique Stripe identifiers; webhook-only writes                                                                                                                                      |
| ip_daily, spend_daily, stripe_events / existing | Deny client access; short-lived abuse hash, spend reservation, replay protection                                                                                                                              |

Lesson completion, conversations, onboarding answers, goals and mistakes initially live in bounded session/profile/content structures; no separate tables until queries demand them. Achievements/streaks derive from evidence and can later be materialized; no table for each badge. Analytics events go to analytics, not duplicated verbatim in Postgres. Dialogue participant IDs/timestamps are part of immutable content JSON; multiple autonomous learner agents or agent tables are unnecessary.

Every user table enables RLS in its migration; ownership policies and server checks are both required. Existing architecture uses routes and service-role DAL rather than granting clients direct wide access. Service role bypasses RLS: every query must scope by server-verified owner. New FK references cascade user deletion where appropriate; shared content survives. Check enums, counters ≥0, payload size, timestamps and bounded ranges. Index only actual lookup paths; add `user_id` indexes for owner-FK cleanup and ensure pagination by timestamp + ID. Aggregate progress from immutable evidence, not counters supplied by browsers.

## Guest persistence and Google auth

| Mechanism                 | Appropriate use                                         | Limitation                                                          |
| ------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------- |
| Ordinary cookies          | Small server-readable preference or session transport   | Sent on requests, size limited; no histories/voice/PII bundles      |
| localStorage              | Non-sensitive UI toggles or recoverable draft           | XSS-readable, synchronous, easily cleared; not auth or entitlements |
| IndexedDB                 | Later offline content/drafts with expiry                | Complexity, XSS-readable; not authoritative progress or secrets     |
| Anonymous server identity | Ownership, quotas, feedback and learning evidence       | Lost browser credentials lose access unless linked                  |
| Hybrid (recommended)      | Supabase identity + server record, small local UI cache | Need clear guest-loss explanation and cross-device linking          |

The [Supabase anonymous guide](https://supabase.com/docs/guides/auth/auth-anonymous) supports converting guests by linking a verified email or OAuth identity. Use the existing UUID when linking a new Google identity; do not sign in as a different user accidentally. [Identity linking documentation](https://supabase.com/docs/guides/auth/auth-identity-linking) distinguishes linking from ordinary login; check manual-linking configuration and SDK behavior during the auth slice.

Prefer Google and email OTP for adult web launch; no passwords or SMS needed yet. OAuth authorization-code flow with PKCE, state/redirect allowlist and only basic identity scopes. Server validates session after callback. The current Supabase SSR cookie mechanism should be audited; do not claim all cookies are HttpOnly unless configured and verified. A server-owned auth flow should use Secure/HttpOnly session transport where supported, SameSite appropriate to OAuth, and avoid exposing tokens to browser storage unnecessarily. CSRF/origin checks on mutations; never trust a submitted owner UUID.

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant A as Auth service
  participant S as App server
  participant D as Postgres
  G->>S: Request save/link (current session)
  S->>D: Create expiring merge/link intent owned by guest
  G->>A: Google PKCE or verified email challenge
  A->>S: Callback with verified identity
  S->>A: Verify permanent session and intent
  alt New identity linked to same UUID
    S->>D: Preserve all owned records unchanged
  else Existing account authenticated
    S->>D: Transactional idempotent merge after user confirmation
  end
  S->>G: Saved result and recoverable account
```

Existing-account merge must prove control of **both** sessions through a server-held, single-use expiring intent bound to callback/state. Never merge because an email string matches, and never accept guest UUID from the request as proof. User sees “Add this practice to your existing account?” Keep events deduplicated by stable IDs; authenticated explicit preferences win, guest-only preferences fill nulls, most recent explicit character preference can be chosen. Recompute skill/vocabulary state from merged evidence; never add mastery scores. Combine usage conservatively for the billing day, not a fresh allowance. Subscription ownership never transfers from a browser claim; reconcile verified Stripe customer/subscription mapping, prevent duplicate checkout when either identity already has an entitlement. Merge repeated callback is a no-op; transactional failure preserves source data. Expired/cancelled callback preserves guest progress. Close anonymous source only after references and recovery verified.

Account prompt: after result/retry, or explicitly before checkout to avoid payment tied only to a disposable cookie. Guest can dismiss save and still see free result. Explain cross-device recovery and storage duration, without forcing signup before learning value.

## APIs and flows

Existing routes: `POST /api/voice/session`, `POST /api/sessions/:id/finish`, `GET /api/sessions/:id`, `GET /api/plan`; checkout action and Stripe webhook remain authoritative. Proposed changes below require approved slices:

| Contract                            | Validated input                                  | Output / invariants                                                            |
| ----------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| PATCH /api/profile                  | allowlisted preferences, expected_version        | Profile + new version, 409 on conflict                                         |
| POST /api/assessments/attempts      | reviewed task/version, answer, attempt UUID      | Stored evidence + next task; server computes objective correctness             |
| POST /api/practice/:sessionId/retry | task instance, response, hint flag, attempt UUID | Evidence status and next review; no client mastery score                       |
| GET /api/learning/next              | available seconds, optional goal                 | Deterministically chosen reviewed task; safe free alternative at cap           |
| POST /api/account/merge             | server intent, verified callback session         | Idempotent result; no arbitrary source/target IDs                              |
| Existing voice mint extension       | character, approved task ID, idempotency UUID    | Existing token/session/seconds shape; repeat same request cannot reserve twice |

Bound text size, transcript turns and request size before model work; 400 malformed, 401 no identity, 403 not entitled, 409 stale/conflicting, 429 quota, 503 budget/provider unavailable. Expected errors are typed service results. RLS tests must include a second guest, authenticated account, forged ownership and replayed merges.

Core voice flow: browser consent → verified guest → atomic reserve of user/IP/global budget → constrained short-lived provider credential → direct mic/audio → stop tracks → ownership-checked finish claim → schema-validated feedback → persisted result → evidence/retry. Client cannot grant paid access or refund its own time. Server budget enforcement with direct credentials must be tested against provider token/session semantics; token expiry alone must not be advertised as verified hard termination until a continuing-session test proves it. If provider cannot enforce the duration/usage ceiling, proxy control or a provider-supported termination mechanism is required before production growth.

Content flow: choose reviewed template/variant → stable cache key `(language, band, goal, objective-set, content/prompt version)` → generate only cache miss under reserved job budget → schema and deterministic key/span checks → educator review for published reusable items → immutable publish → reuse. Never share private transcript-derived content via a public cache key. User-specific explanations cache by owner and session/version.

Multi-character flow: one structured dialogue script request returns participant IDs, ordered turns, target phrases and comprehension items → validate → synthesize each turn with fixed per-character voice → attach clip duration/timing → cache public assets → browser plays serially and routes audio envelope to the active character. No simultaneous audio or multi-agent orchestration. “Join” pauses the clip, collects one response, then resumes; defer open-ended branching until quality gates pass.

## AI provider decision and evaluation

Keep current Gemini Live and structured Flash adapter until matched-task benchmarks justify replacement. Provider model names observed in code are `gemini-live-1` and `gemini-3.8-flash`; current [Google pricing](https://aistudio.google.com/docs/pricing) confirms them. Existing `VoiceProvider` owns realtime lifecycle; structured generation has a separate boundary and no tools.

| Path                           | What it offers                                                                                                                                | Trade-off / evidence needed                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Gemini Live direct WebSocket   | Existing integration; streaming audio, transcription; scoped credentials                                                                      | Benchmark noise, interruptions and mobile latency; context billing must be measured                                                  |
| OpenAI realtime mini           | Official [realtime model](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini) supports realtime voice at a lower priced tier | Replacement requires transport/event adaptation, matched voice evaluation and measured tokens; not automatically cheaper per session |
| STT → text model → TTS         | Inspectable text, cacheable audio and easier turn control                                                                                     | More latency stages, less natural interruption; useful for guided activities                                                         |
| Azure pronunciation assessment | Specialized audio feedback and scripted exercises                                                                                             | Locale/feature costs and bias evaluation; not required for conversational MVP                                                        |

Do not assert comparative quality, reliability, multilingual teaching ability or latency without testing. Prefer reviewed pre-generated content/audio for lessons; real-time generation only for the learner's unpredictable response. Distinct voices do not require distinct LLM agents. Memory context is bounded summaries/evidence, not entire chat histories; retrieval uses goal/due-date indexes before considering vector search.

Evaluation pack before prompt/model changes: 60 teacher-reviewed exchanges spanning intended levels, accents, short/noisy transcripts, code-switching, acceptable variants, no-error speech, refusal, injection and sensitive disclosures; 20 lesson items with answer/evidence keys. Hold out evaluation examples from prompt tuning. Two educator raters adjudicate disagreement. Score correction validity, preservation of meaning, task alignment, comprehensibility, target difficulty and tone. Proposed gates: ≥95% valid corrections, zero fabricated quotations/severe shaming, all JSON valid or safely rejected, no incorrect published answer key, all low-evidence cases abstain appropriately. These targets are release criteria, not measured results. Compare cost, p50/p95 latency and disconnect frequency on the same scripts; stage rollout and preserve prior prompt/model versions for rollback. Never ask an LLM alone to certify its own teaching quality.

## Security, reliability, retention and operations

- Atomic reservations precede minting and generation, not eventual telemetry. Add per-request idempotency and one-active-session lease; retry existing result/status instead of starting another paid call. Commit a reservation state before external work and record failures with conservative liability until reconciled.
- One timeout and at most one bounded retry for safe transient operations; cap total attempts/tokens per logical job. Do not automatically retry a voice call on reconnect without checking the original reservation. Unknown provider usage is “unreconciled,” never treated as free (current Flash catch returns cost 0, an accounting gap to address).
- Daily budget includes live, feedback, lesson generation, retries and trial usage. Alerts at 50/80%, refuse new expensive jobs at 100%; in-flight reserved liability counts. Provider-side budgets and kill switch are defense in depth, not assumed instantaneous hard limits.
- Cancel audio capture, output and network streams on end/navigation; generation cancellation may still incur provider charges. Debounce duplicate clicks, bound polling, dead-letter failed background jobs after one retry, unique job key and lease timeout. Cron cleanup/reconciliation once daily initially; no queue service until asynchronous audio generation requires durable jobs.
- Authenticate on server, validate with zod, scope service-role reads, verify Stripe raw-body signatures, store replay IDs and reconcile current provider state. Replayed/out-of-order webhooks must not regress entitlement; deletion/subscription cancellation must be coordinated.
- Structured logs contain request/model/prompt version, timing, token modalities, reservation/actual cost and safe error class. No transcript, audio, email, auth token or Stripe identifiers in product analytics. Treat prompts/transcripts as untrusted data; no model tools, executable output or HTML rendering.
- Mic note explains provider processing before permission; app does not save raw voice. Browser permission is not consent for durable recording/research. Voice consent, memory preferences and optional analytics are separate. No session replay on voice/payment routes. Use paid API privacy settings and review provider retention/DPA before production; “not used for training” does not mean zero retention.
- Proposed retention: anonymous transcripts/results 7 days inactive, linked raw transcripts 30 days, opted-in learning evidence up to 12 months inactive, operational payload-free logs 30 days, daily IP hash delete after 48 hours. Financial event records follow jurisdiction/accounting requirements with minimized identifiers; identify applicable rules with counsel rather than promising blanket erasure. Model-provider retention and backups disclosed separately.
- Delete flow disables future sessions/jobs, revokes sessions, coordinates subscription cancellation, deletes private rows/audio assets if any, removes analytics identity, and documents backup expiry. Export includes preferences, evidence and results. Rate-limit deletion/export and reauthenticate for sensitive actions.
- Adults only recommended for launch. If children are included, first resolve parental consent, age-appropriate dialogue, purchase controls, moderation and jurisdiction-specific privacy obligations with legal review. Do not silently repurpose an adult companion for children.

Before a slice ships: meaningful unit tests (quota races, scoring, scheduler), local RLS integration, OAuth/merge replay and conflict cases, Stripe duplicate/out-of-order tests, browser mic denied/drop/cancel cases, keyboard/reduced motion and 375/1280 layouts. Docs-only planning does not demonstrate those gates passed.
