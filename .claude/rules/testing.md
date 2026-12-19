---
paths:
  - "**/*.test.ts"
  - "tests/**"
  - "vitest.config.mts"
  - "playwright.config.ts"
---

# Testing

Test where a bug would cost money or trust; skip tests that only restate the implementation.

- **Unit (Vitest, `*.test.ts` next to the code):** services and pure logic: caps and remaining minutes, the spend
  ceiling, entitlements from a subscription row, the feedback JSON parser, jelly spring maths.
- **Integration:** the webhook handler with a signed Stripe fixture (`stripe.webhooks.generateTestHeaderString`)
  against a local Supabase, checking idempotency (the same event twice → one row).
- **E2E (Playwright, `tests/e2e`):** one main journey on desktop and mobile with the voice provider mocked
  (`NEXT_PUBLIC_VOICE_PROVIDER=mock`): land → talk → result → paywall → checkout redirect. Plus the smoke test.
- Assert behaviour users see (text, roles, URLs) using `getByRole`, not CSS selectors.
- No `test.skip`, `.only` or loosened assertions to make CI pass. A flaky test is a bug: fix it or report it.
- Run `npm run test` after a logic change and `npm run test:e2e` after a UI-flow change, and paste the summary.
