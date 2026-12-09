import { describe, expect, it } from "vitest";
import type { StatusEntry } from "@gitmanager/shared-types";
import {
  bucketStatusEntry,
  groupStatusEntries,
  validateCommitMessage,
} from "./repository-status";

function entry(partial: Partial<StatusEntry> & Pick<StatusEntry, "path">): StatusEntry {
  return {
    kind: "ordinary",
    xy: "  ",
    origPath: null,
    ...partial,
  };
}

describe("bucketStatusEntry", () => {
  it("maps untracked and conflicted kinds", () => {
    expect(bucketStatusEntry(entry({ kind: "untracked", xy: "??", path: "a" }))).toEqual([
      "untracked",
    ]);
    expect(bucketStatusEntry(entry({ kind: "unmerged", xy: "UU", path: "b" }))).toEqual([
      "conflicted",
    ]);
  });

  it("maps staged and unstaged via xy index/worktree columns", () => {
    expect(bucketStatusEntry(entry({ xy: "M ", path: "staged.ts" }))).toEqual(["staged"]);
    expect(bucketStatusEntry(entry({ xy: " M", path: "unstaged.ts" }))).toEqual(["unstaged"]);
    expect(bucketStatusEntry(entry({ xy: "MM", path: "both.ts" }))).toEqual([
      "staged",
      "unstaged",
    ]);
  });

  it("treats the porcelain-v2 dot as unmodified", () => {
    expect(bucketStatusEntry(entry({ xy: ".M", path: "worktree.ts" }))).toEqual(["unstaged"]);
    expect(bucketStatusEntry(entry({ xy: "M.", path: "index.ts" }))).toEqual(["staged"]);
    expect(bucketStatusEntry(entry({ xy: "..", path: "clean.ts" }))).toEqual([]);
  });
});

describe("groupStatusEntries", () => {
  it("deduplicates paths per bucket", () => {
    const grouped = groupStatusEntries([
      entry({ xy: "M ", path: "same.ts" }),
      entry({ xy: "M ", path: "same.ts" }),
      entry({ xy: "??", path: "new.ts", kind: "untracked" }),
    ]);
    expect(grouped.staged).toHaveLength(1);
    expect(grouped.untracked).toHaveLength(1);
  });
});

describe("validateCommitMessage", () => {
  it("requires non-empty trimmed message", () => {
    expect(validateCommitMessage("")).toEqual({
      valid: false,
      error: "Commit message is required.",
    });
    expect(validateCommitMessage("  \n  ")).toEqual({
      valid: false,
      error: "Commit message is required.",
    });
    expect(validateCommitMessage("feat: ship")).toEqual({ valid: true });
  });
});