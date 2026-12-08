import { describe, expect, it } from "vitest";
import { generateCommitMessage } from "./generate-commit-message";
import type { GroupedStatusEntries } from "./repository-status";

function emptyGroups(): GroupedStatusEntries {
  return { staged: [], unstaged: [], untracked: [], conflicted: [] };
}

describe("generateCommitMessage", () => {
  it("returns null when there are no changes", () => {
    expect(generateCommitMessage(emptyGroups())).toBeNull();
  });

  it("prefers staged files over working tree", () => {
    const grouped = emptyGroups();
    grouped.staged = [{ kind: "ordinary", xy: "M ", path: "apps/desktop/src/App.tsx" }];
    grouped.unstaged = [{ kind: "ordinary", xy: " M", path: "README.md" }];
    const result = generateCommitMessage(grouped);
    expect(result?.source).toBe("staged");
    expect(result?.subject).toMatch(/^feat\(desktop\):/);
    expect(result?.full).toContain("App.tsx");
    expect(result?.full).not.toContain("README.md");
  });

  it("falls back to working tree when nothing is staged", () => {
    const grouped = emptyGroups();
    grouped.untracked = [{ kind: "untracked", xy: "??", path: "docs/guide.md" }];
    const result = generateCommitMessage(grouped);
    expect(result?.source).toBe("working");
    expect(result?.subject).toMatch(/^docs(\(docs\))?:/);
  });

  it("marks deletions as chore remove", () => {
    const grouped = emptyGroups();
    grouped.staged = [{ kind: "ordinary", xy: "D ", path: "apps/desktop/src/Old.tsx" }];
    const result = generateCommitMessage(grouped);
    expect(result?.subject).toMatch(/remove Old\.tsx/);
  });
});
