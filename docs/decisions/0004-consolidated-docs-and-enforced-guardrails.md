# 0004: Consolidated docs; guardrails enforced by tools, not prompts

- **Status:** accepted
- **Date:** 2026-12-19

## Context

The setup brief listed ~17 documents and asked for safe autonomy for AI agents. In a 72-hour build, each extra doc
is something that drifts out of date, and prompt-only rules do not stop an agent that misreads them.

## Decision

- **Docs:** one source per concern: `AGENTS.md` (brief and scope), `CLAUDE.md` (working manual), `DESIGN.md`
  (visual system), `docs/architecture.md` (system, data, security, observability, performance, deployment),
  `docs/implementation-plan.md`, `docs/DEVLOG.md`, ADRs. Other files link to these rather than repeat them.
- **Guardrails, in layers:** CLAUDE.md and `.claude/rules` _guide_. `.claude/settings.json` permissions
  (deny > ask > allow), the Bash sandbox, `.claude/hooks/guard-bash.mjs`, ESLint boundaries, RLS and CI _enforce_.
  Secrets are safe because they cannot be read, not because a prompt asks.

## Consequences

- Fewer files to keep true; reviewers find everything from the README.
- Some friction: e2e and vendoring needed approved unsandboxed runs; the guard hook has false positives on text that
  merely mentions a blocked pattern. Both are recorded in the DEVLOG.
