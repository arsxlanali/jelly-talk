import { describe, expect, it } from "vitest";
import { lintCommitMessage } from "./commit-message.mjs";

describe("lintCommitMessage", () => {
  it("accepts a scoped conventional commit with a body", () => {
    expect(
      lintCommitMessage("feat(voice): mint Gemini tokens only when minutes remain\n\nWhy: free-tier spend."),
    ).toEqual([]);
  });

  it("accepts merge commits created by GitHub", () => {
    expect(lintCommitMessage("Merge pull request #3 from user/feat/voice-spike")).toEqual([]);
  });

  it("rejects a header without a type", () => {
    expect(lintCommitMessage("added the voice route")).toHaveLength(1);
  });

  it("rejects generic subjects and capitalised or punctuated ones", () => {
    expect(lintCommitMessage("chore: update")).toEqual([expect.stringMatching(/says nothing/)]);
    expect(lintCommitMessage("fix(ui): Fix the button.")).toHaveLength(2);
  });

  it("rejects AI co-author trailers", () => {
    const message = "docs: explain caps\n\nBody.\n\nCo-Authored-By: Claude Opus <noreply@anthropic.com>";
    expect(lintCommitMessage(message)).toEqual(["No AI co-author trailers in this repo."]);
  });

  it("ignores git's comment lines", () => {
    expect(lintCommitMessage("test(e2e): cover paywall\n\n# Please enter the commit message")).toEqual([]);
  });
});
