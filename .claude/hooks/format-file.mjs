#!/usr/bin/env node
// PostToolUse(Edit|Write): format the edited file with the project's Prettier config.
// Never blocks: a formatting failure is reported to Claude as context, not as an error.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8"));
const filePath = String(input?.tool_input?.file_path ?? "");
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

const insideProject = filePath.startsWith(projectDir) && !relative(projectDir, filePath).startsWith("..");
const formattable = /\.(ts|tsx|mts|mjs|js|json|css|md|yml|yaml)$/.test(filePath);

if (insideProject && formattable && !filePath.includes("/node_modules/")) {
  try {
    execFileSync("npx", ["prettier", "--write", "--log-level", "warn", filePath], {
      cwd: projectDir,
      stdio: "pipe",
    });
  } catch (error) {
    process.stdout.write(`Prettier could not format ${filePath}: ${String(error)}\n`);
  }
}
process.exit(0);
