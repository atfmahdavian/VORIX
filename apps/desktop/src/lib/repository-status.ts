import type { RepositoryStatus, StatusEntry } from "@gitmanager/shared-types";

export type FileChangeBucket = "staged" | "unstaged" | "untracked" | "conflicted";

export interface GroupedStatusEntries {
  staged: StatusEntry[];
  unstaged: StatusEntry[];
  untracked: StatusEntry[];
  conflicted: StatusEntry[];
}

export function bucketStatusEntry(entry: StatusEntry): FileChangeBucket[] {
  if (entry.kind === "ignored") return [];
  if (entry.kind === "untracked") return ["untracked"];
  if (entry.kind === "unmerged") return ["conflicted"];

  const xy = entry.xy.length >= 2 ? entry.xy : `${entry.xy} `;
  const index = xy[0] ?? " ";
  const worktree = xy[1] ?? " ";

  if (index === "U" || worktree === "U" || (index === "D" && worktree === "D")) {
    return ["conflicted"];
  }

  // `git status --porcelain=v2` writes `.` for an unmodified side, and older
  // callers send a space. Both mean "no change here".
  const modified = (flag: string) => flag !== " " && flag !== "." && flag !== "?";

  const buckets: FileChangeBucket[] = [];
  if (modified(index)) buckets.push("staged");
  if (modified(worktree)) buckets.push("unstaged");
  return buckets;
}

export function groupStatusEntries(entries: StatusEntry[]): GroupedStatusEntries {
  const groups: GroupedStatusEntries = {
    staged: [],
    unstaged: [],
    untracked: [],
    conflicted: [],
  };

  const seen = new Map<FileChangeBucket, Set<string>>();

  for (const bucket of Object.keys(groups) as FileChangeBucket[]) {
    seen.set(bucket, new Set());
  }

  for (const entry of entries) {
    for (const bucket of bucketStatusEntry(entry)) {
      const keys = seen.get(bucket)!;
      const key = entry.path;
      if (keys.has(key)) continue;
      keys.add(key);
      groups[bucket].push(entry);
    }
  }

  return groups;
}

export function isWorkingTreeClean(status: RepositoryStatus): boolean {
  return status.entries.filter((entry) => entry.kind !== "ignored").length === 0;
}

export interface CommitMessageValidation {
  valid: boolean;
  error?: string;
}

export function validateCommitMessage(message: string): CommitMessageValidation {
  const trimmed = message.trim();
  if (!trimmed) {
    return { valid: false, error: "Commit message is required." };
  }
  if (trimmed.length > 72_000) {
    return { valid: false, error: "Commit message is too long." };
  }
  return { valid: true };
}