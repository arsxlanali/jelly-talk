#!/usr/bin/env node
// PreToolUse(Bash) guard. Exit code 2 blocks the call and shows stderr to Claude.
// Enforcement layer for rules that permission globs cannot express (pipes, flags anywhere in a command).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8"));
const command = String(input?.tool_input?.command ?? "");

const blocked = [
  [/\b(curl|wget)\b[^|]*\|\s*(sudo\s+)?(ba|z|)sh\b/, "Piping a remote script into a shell is not allowed."],
  [/--no-verify\b/, "Bypassing git hooks (--no-verify) is not allowed."],
  [/\bgit\s+push\b.*(\s-f\b|--force)/, "Force-pushing rewrites history and is not allowed."],
  [
    /(^|[\s;&|])(cat|less|more|head|tail|bat|grep|rg|sed|awk|source|\.)\s[^;&|]*\.env(?!\.example)(\.|\b)/,
    "Reading .env files is not allowed; use .env.example for variable names.",
  ],
  [/\b(printenv|env)\b\s*($|[|;&])/, "Dumping the environment can expose secrets."],
  [
    /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+(\/|~|\$HOME|\.\.)(\s|\/|$)/,
    "Recursive delete outside the project is not allowed.",
  ],
  // `db push` stays an "ask" in settings.json (migrations need approval); wiping a remote database is never the agent's call.
  [
    /\bsupabase\s+db\s+reset\b.*\s--(linked|db-url)\b/,
    "Resetting a remote database is not allowed; the engineer runs it.",
  ],
];

function block(reason) {
  process.stderr.write(`Blocked by .claude/hooks/guard-bash.mjs: ${reason}\n`);
  process.exit(2);
}

for (const [pattern, reason] of blocked) {
  if (pattern.test(command)) block(reason);
}

// Work lands on main only through merged pull requests. The one exception is the root commit of an
// empty repository, which a PR needs as its base.
if (/\bgit\s+commit\b/.test(command)) {
  const git = (...args) => spawnSync("git", args, { cwd: input?.cwd ?? process.cwd(), encoding: "utf8" });
  const branch = git("rev-parse", "--abbrev-ref", "HEAD").stdout.trim();
  const hasCommits = git("rev-parse", "--verify", "--quiet", "HEAD").status === 0;
  if (branch === "main" && hasCommits) {
    block("Direct commits to main are not allowed. Create a branch: git switch -c <type>/<scope>.");
  }
}
process.exit(0);
