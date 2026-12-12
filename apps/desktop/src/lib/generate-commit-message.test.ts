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
    expect(result?.full).toBe("Update App.tsx");
    expect(result?.full).not.toContain("README.md");
  });

  it("counts files in their shared folder", () => {
    const grouped = emptyGroups();
    grouped.staged = [
      { kind: "ordinary", xy: "M ", path: "apps/desktop/src/a.ts" },
      { kind: "ordinary", xy: "M ", path: "apps/desktop/src/b.ts" },
    ];
    expect(generateCommitMessage(grouped)?.full).toBe(
      "Update 2 files in apps/desktop/src",
    );
  });

  it("counts files when they share no folder", () => {
    const grouped = emptyGroups();
    grouped.staged = [
      { kind: "ordinary", xy: "M ", path: "apps/desktop/a.ts" },
      { kind: "ordinary", xy: "M ", path: "packages/ui/b.ts" },
    ];
    expect(generateCommitMessage(grouped)?.full).toBe("Update 2 files");
  });

  it("uses the change type as the verb", () => {
    const added = emptyGroups();
    added.untracked = [{ kind: "untracked", xy: "??", path: "docs/guide.md" }];
    expect(generateCommitMessage(added)?.full).toBe("Add guide.md");

    const removed = emptyGroups();
    removed.staged = [{ kind: "ordinary", xy: "D ", path: "apps/desktop/src/Old.tsx" }];
    expect(generateCommitMessage(removed)?.full).toBe("Delete Old.tsx");
  });
});
