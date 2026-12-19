---
name: new-slice
description: Plan a vertical slice (one user-visible capability, end to end) before writing code. Use when starting any item from docs/implementation-plan.md or any new feature.
---

# Plan a vertical slice

Write the plan in chat and **wait for the engineer's approval** before you edit product code. Keep it under ~40 lines.

```
## Slice: <name>  (roadmap item N)
Goal: <what the user can do after this, one sentence>
Acceptance: <3–6 checkable bullets, including the empty/error states>

Options considered: <only if there is a real choice: 2 options, trade-off, recommendation>

Files
- src/app/...          (route / page)
- src/features/<x>/... (components, hooks)
- src/server/services/... + src/server/db/...
- supabase/migrations/... (if the schema changes: tables, RLS policies, indexes)

Data: <inputs (zod schema), outputs, rows written>
Cost/abuse: <does this spend money or call AI? which guard applies?>
Analytics: <events fired>
Tests: <unit for …, e2e step for …>
Risks / unknowns: <API details to check in the docs first>
Commits: <2–5 small conventional commits>
```

After approval: build in the order db → service (+ unit tests) → route/action → UI → states, then run the
`verify` skill, add a line to `docs/DEVLOG.md` for any problem hit, and commit.
