> Updated approval: Google first (21 December 2026). The email-code approach below is superseded by [Google authentication](../engineering/google-auth.md). Google linking preserves guest identity; existing-account conflicts preserve the guest and require separate sign-in rather than automatic merging.

# Saved practice and a useful return visit

Approved by the engineer's “do that” after the four-step slice proposal, 21 December 2026.

Goal: finish a call, keep the report under a recoverable identity, reopen previous reports, and practise one correction.

Acceptance:

- Existing private session rows power history; server-derived ownership and Plus report filtering remain intact.
- Guests can link a new verified email without changing UUID; returning users can request an email code without creating another account.
- Existing-email conflicts preserve guest identity and explain how to recover the existing account separately; automatic account merging is outside this slice.
- Results offer a self-guided read/hide/recall/reveal exercise using an existing correction; no pronunciation or mastery claims and no AI calls.
- History and account forms have loading, empty, error, success and keyboard/mobile states.

Files: features/practice schemas/components/hooks; server/db/practice.ts; server/services/practice.ts, account.ts, visitor.ts; app/practice page/API, account actions/form; result-stage integration and shared navigation. Existing sessions/index suffice; no database migration or new dependency.

Data: zod-validated email/code inputs; Supabase owns verified identity. History returns bounded summaries only, cursor-paginated; full reports still use existing owner/entitlement-checked endpoint. No local transcript/credential storage. Self-guided recall is not persisted as learning evidence.

Cost: no additional AI spend. Supabase email rate limits plus a signed server session's cooldown protect delivery; email verification remains provider-enforced. Configure mail templates to display codes. No analytics SDK exists yet; do not send emails or reports to analytics.

Design: existing peach world, Fredoka headings/Atkinson reading text, jelly surfaces and capsule controls. History is a quiet reading view with dated sentence previews. Reuse existing call/result character stage; no new renderer or animation library.

Tests: auth flow mocks verify same-owner linking and failure behavior; DAL ownership/cursor and service payload tests; browser report→recall→history, pagination, save states and returning account paths at mobile/desktop. Run check/build/e2e; live SMTP/provider linking requires configured Supabase and is reported separately.

Commits intended: feat(auth): add email recovery; feat(feedback): add practice history and recall; test(practice): verify saved practice journey. Preserve the existing uncommitted research pack.
