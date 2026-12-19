---
paths:
  - "src/app/**"
  - "src/features/**"
  - "src/components/**"
---

# Frontend

- Server Components by default. Add `"use client"` only to the smallest leaf that needs state, effects, the mic,
  audio or animation (the jelly, the call controls, the paywall form).
- Every screen ships four states: **loading** (a skeleton shaped like the content), **empty**, **error** (says what
  happened and the next step, in plain words) and **success**. Route groups get an `error.tsx`.
- Mobile first: design at 375 px, then 768 and 1280. Tap targets ≥ 44 px. The talk screen must work one-handed.
- Accessibility: real `<button>`/`<a>`, visible `:focus-visible` rings, labels on every control, `aria-live` for
  call status ("Pip is listening"), contrast AA. Everything works with a keyboard.
- Copy is specific to this product, in Pip's warm voice. No "Welcome to our app", no lorem ipsum, no emoji as icons.
- Track funnel events with `track()` from `src/lib/analytics.ts` using the names in `docs/architecture.md#analytics`.
- Performance: no client library over ~30 kB gzip without asking. Fonts via `next/font`. Images via `next/image`.
  Lazy-load anything only used after the call starts.
- Before you build or restyle UI, read `DESIGN.md` and use the `frontend-design` skill.
