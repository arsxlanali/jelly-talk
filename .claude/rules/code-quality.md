# Code quality

Principles, in the order they win when they conflict: **KISS and YAGNI → correctness at the boundaries → single source
of truth → DRY.** An abstraction must pay for itself today.

| Do                                                                                  | Don't                                                               |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Write the plain version first; extract on the second real use.                      | Add a factory, a generic repository or a config option "for later". |
| Validate once at the boundary (zod), then trust the types inside.                   | Re-check `if (!user)` in five layers.                               |
| Use the return type for expected failures (`{ ok: false, reason: "cap_reached" }`). | Throw for control flow, or `catch {}` and carry on.                 |
| Name things after the domain: `remainingSecondsToday`, `mintVoiceToken`.            | `data`, `handleStuff`, `utils2`.                                    |
| Keep a function under ~40 lines and complexity under 12 (lint enforces 12).         | Grow one 300-line component with every state in it.                 |
| Derive values (`isPlus = subscription?.status === "active"`).                       | Store a copy of something you can compute.                          |
| Comment _why_ (a constraint, a trade-off, a link to the docs).                      | Comment _what_ the next line does.                                  |

Hard rules (lint or review rejects these):

- No `any`, no `as` casts to silence the compiler, no non-null `!`. Narrow with zod or type guards.
- No floating promises. No `console.*` outside `src/lib/logger.ts`.
- No dead code, no commented-out code, no TODO without a linked note in `docs/DEVLOG.md`.
- No new dependency without one line in the commit or PR saying why the platform or existing code is not enough.
- Never weaken a type, a lint rule or a test to make something pass. Fix the cause, or stop and say so.
- Errors are logged once, where they are handled, with `logger.error(event, { requestId, … })`.
