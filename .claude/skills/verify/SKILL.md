---
name: verify
description: Self-verification before saying a change is done. Use after finishing any slice, fix or UI change, and before every commit that claims something works.
---

# Verify a change

Do every step that applies, in order. Report what you ran and what it printed; never say "should work".

1. **Requirements.** Re-read the approved slice plan (or the user's request). List each acceptance criterion and
   whether this change meets it.
2. **Static checks.** `npm run check` (typecheck, lint with zero warnings, format, unit tests). Paste the summary lines.
3. **Build.** `npm run build`. Note any new warnings and any route that unexpectedly became dynamic or static.
4. **Flow in a browser.** Start `npm run dev` and use the Playwright MCP to walk the affected flow as a first-time
   user (no cookies). For the voice call, use the mock provider unless the change is to the live provider itself.
5. **Console and network.** Read the browser console and failed requests. Zero errors is the bar; explain any warning.
6. **Screenshots** at 375×812 and 1280×800. Compare them with `DESIGN.md`: tokens, one accent, spacing rhythm, focus rings.
7. **States.** Force loading (throttle), empty, error (stop the API or mock a 500) and success. Each must look designed.
8. **Edge cases** for this change: cap reached, anonymous vs signed-in vs Plus, mic denied, reloading mid-flow.
9. **Diff.** `git diff` and review: no stray logs, no unrelated changes, no TODOs, no secrets, docs updated if a
   decision changed (`docs/architecture.md`, `DESIGN.md`, `docs/DEVLOG.md` for problems hit).
10. **Report honestly.** What works (with evidence), what was not verified and why, known limitations.
