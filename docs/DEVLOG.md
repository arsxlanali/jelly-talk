# Devlog

Problems, dead ends and fixes as they happened. Newest last. These feed the README and the video.

## 2026-12-19: Foundation

- **Pushback on scope.** The setup prompt asked for ~17 docs plus OpenTelemetry, Grafana, queues, staging and
  feature flags. For a 72-hour, one-engineer product that is a day of work with no user value. We kept one doc per
  concern (architecture, design, plan, ADRs) and wrote down a _trigger_ for each deferred tool (architecture §8, §11).
- **create-next-app refuses a non-empty folder.** The repo already had AGENTS.md and CLAUDE.md, so we scaffolded in a
  scratch folder and copied the files in. Next 16.5 now writes its own `AGENTS.md` block, and `next dev` re-adds it if it is
  missing, so we appended it to ours instead of fighting it.
- **Next 16.5 ships its docs in `node_modules/next/dist/docs/`.** We use them as the source of truth over model
  memory (CLAUDE.md says so).
- **Vitest 5 peer conflict with `@types/node@20`** from the scaffold. Not forced with `--legacy-peer-deps`: the real
  fix (confirmed by Next's bundled Vitest guide) is `@types/node@24` to match Node 24 LTS; `engines` set to `>=24.15`.
- **ESLint 10** rejects `no-console: ["error", { allow: [] }]` (an empty array is invalid); it is plain `"error"` now.
- **Lazy env validation.** Parsing env at import would make CI and `next build` need production secrets. `serverEnv()`
  validates on first use and lists every missing name at once.
- **Husky not enabled by the agent.** Enabling it sets git's `core.hooksPath`, which our agent rules forbid. The
  hook file is committed; the engineer runs `npx husky` once.
- **Design-tell check.** The vendored frontend-design skill names "cream background + terracotta accent" as the
  most common AI look. Pip is peach, so the paper is a cool neutral (`#F6F7F9`) on purpose.
- **Contrast check.** `success #1F8A5B` on white is about 4.3:1 (fails AA for body text) → `#1A7A50` (about 5.3:1).
- **The guard hook caught its own author.** `guard-bash.mjs` blocked my test command and later a commit message,
  because both contained the text `curl … | bash`. Matching on the whole command string gives false positives; we
  accept that for a guard and pass commit messages through a file.
- **A guard regex that never matched.** `\b--linked` fails because there is no word boundary between a space and
  `-`. The test table caught it. We also changed the rule itself: migrations need _approval_ (ask), only a remote
  reset is blocked outright.
- **Sandbox side effects, one by one.** With the Bash sandbox on: (1) npm failed with a misleading "root-owned cache"
  error, which was really the sandbox denying writes to `~/.npm`, so we allowed that cache path; (2) Chromium aborts with
  `bootstrap_check_in … Permission denied` (it cannot register its Mach port under Seatbelt), so Playwright is in
  `sandbox.excludedCommands`; (3) on this machine an admin policy ignores repo-level `excludedCommands`, so the agent
  runs e2e with an explicit, approved unsandboxed call.
- **Correction from the engineer: commit discipline.** The first pass committed straight to `main` with broad
  messages and an AI co-author trailer. The engineer stopped the push and asked for real branch/PR practice. Since
  nothing had been pushed, the local history was rebuilt: `main` holds only the brief; the foundation arrives through
  three topic branches and PRs with scoped commits. The rules are now enforced, not just written: `attribution` off
  in `.claude/settings.json`, a tested `commit-msg` hook (Conventional Commits, no generic subjects, no AI trailers),
  `pre-commit` and the agent guard refuse commits on `main` (except the root commit a PR needs as its base).
