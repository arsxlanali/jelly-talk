# 0002: Anonymous Supabase sign-in first, email at the paywall

- **Status:** accepted
- **Date:** 2026-12-19

## Context

The brief asks for value within the first minute without instructions. A sign-up form before the first call costs
most of the visitors. But we still need an identity for caps, stored sessions and RLS.

## Options

1. **Supabase anonymous sign-in on first "Talk", then link an email with `updateUser` at the paywall.** One user id
   from first visit to paying; RLS works from second one.
2. **No auth until the paywall; usage tracked by cookie or IP.** Simpler at first, but sessions written before
   sign-up must be migrated, and the caps are easy to dodge.
3. **Sign-up first.** Simplest backend, worst first minute.

## Decision

Option 1. Anonymous users are capped harder (Pip only, 3 min/day) and also rate-limited per IP, because new
anonymous accounts are free to create.

## Consequences

- Turn on anonymous sign-ins in the Supabase project, with CAPTCHA or Turnstile later if abuse shows up.
- Clearing cookies gives a new anonymous user, so the per-IP limit and the global spend ceiling are the real backstop.
- The email-link step must keep the same user id (link, don't create), so the first result and the subscription share one owner.
