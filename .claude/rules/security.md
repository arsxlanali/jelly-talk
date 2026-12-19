# Security

Prompts guide; enforcement lives in `.claude/settings.json` (deny rules, sandbox), `.claude/hooks/guard-bash.mjs`, RLS and CI.
Follow these anyway; do not test the fences.

- **Secrets:** env vars only, read through `src/lib/env.ts` on the server. `NEXT_PUBLIC_*` means public: never put
  a secret there. Never read `.env*` files; `.env.example` holds the names.
- **Never log or send to analytics:** transcripts, audio, emails, tokens, Stripe ids. The logger redacts known keys;
  do not rely on that, avoid passing them.
- **Auth:** every server entry point gets the user from Supabase on the server (`auth.getUser()`), never from the
  request body. Anonymous users are real users with RLS.
- **RLS on every table**, policy per operation. The service-role client is used only in `src/server/**`, only for
  writes the user must not do themselves (subscriptions, usage, spend).
- **AI spend:** mint a voice token only after the minutes-left, per-IP and global daily ceiling checks pass. Token TTL
  ≤ the session cap. Log tokens and the estimated cost of every model call.
- **Stripe webhook:** verify the signature on the raw body, store `event.id` first (idempotency), then apply.
- **Model output** (feedback JSON) is untrusted: parse with zod, render as text, never as HTML.
- **Production:** no writes to a production database or Stripe live mode from the agent. The engineer runs those.
- Ask before: installing packages, migrations against a remote DB, deploys, pushes, anything in `.github/` or `.claude/`.
