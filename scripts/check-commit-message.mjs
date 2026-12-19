// Entry point for .husky/commit-msg: `node scripts/check-commit-message.mjs <path-to-message-file>`.
import { readFileSync } from "node:fs";
import { lintCommitMessage } from "./commit-message.mjs";

const file = process.argv[2];
if (!file) {
  process.stderr.write("usage: check-commit-message.mjs <message-file>\n");
  process.exit(2);
}

const problems = lintCommitMessage(readFileSync(file, "utf8"));
if (problems.length > 0) {
  process.stderr.write(`Commit message rejected:\n${problems.map((p) => `  - ${p}`).join("\n")}\n`);
  process.exit(1);
}
