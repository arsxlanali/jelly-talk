// Validates a commit message against the repo's conventions (CLAUDE.md "Git").
// Used by .husky/commit-msg; the rules live here so they are unit-tested.

const TYPES = ["feat", "fix", "refactor", "perf", "test", "docs", "style", "build", "ci", "chore", "revert"];
const HEADER = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9-]+\\))?!?: (.+)$`);
const GENERIC_SUBJECTS = /^(update|updates|changes|fix|fixes|wip|misc|stuff|minor|cleanup|tweaks?)\.?$/i;
const AI_TRAILER = /^co-authored-by:.*\b(claude|anthropic|copilot|chatgpt|openai)\b/im;

/** @returns {string[]} problems; empty when the message is acceptable */
export function lintCommitMessage(message) {
  const lines = message
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .join("\n")
    .trim()
    .split("\n");
  const header = lines[0] ?? "";
  if (/^(Merge|Revert) /.test(header)) return [];

  const problems = [];
  const match = HEADER.exec(header);
  if (!match) {
    problems.push(`Header must be "type(scope): subject" with type one of: ${TYPES.join(", ")}.`);
  } else {
    const subject = match[3] ?? "";
    if (GENERIC_SUBJECTS.test(subject)) problems.push(`Subject "${subject}" says nothing; name the change.`);
    if (/^[A-Z]/.test(subject)) problems.push("Subject starts lowercase (imperative: add, fix, move).");
    if (subject.endsWith(".")) problems.push("Subject has no trailing period.");
  }
  if (header.length > 72) problems.push(`Header is ${header.length} chars; keep it to 72.`);
  if (lines.length > 1 && lines[1] !== "")
    problems.push("Leave a blank line between the header and the body.");
  if (AI_TRAILER.test(message)) problems.push("No AI co-author trailers in this repo.");
  return problems;
}
