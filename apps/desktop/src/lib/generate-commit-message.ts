import type { StatusEntry } from "@gitmanager/shared-types";
import type { GroupedStatusEntries } from "@/lib/repository-status";

export type CommitChangeAction = "add" | "update" | "delete" | "rename" | "conflict";

export interface CommitChangeSummary {
  path: string;
  action: CommitChangeAction;
  scope: string | null;
}

export interface GeneratedCommitMessage {
  subject: string;
  body: string;
  full: string;
  source: "staged" | "working";
  files: CommitChangeSummary[];
}

function basename(path: string): string {
  return path.split(/[/\\]/).filter(Boolean).at(-1) ?? path;
}

function dirnameScope(path: string): string | null {
  const parts = path.split(/[/\\]/).filter(Boolean);
  if (parts.length < 2) return null;
  // Prefer meaningful folder: apps/desktop → desktop, packages/ui → ui
  if (parts[0] === "apps" || parts[0] === "packages" || parts[0] === "src") {
    return parts[1] ?? parts[0] ?? null;
  }
  return parts[0] ?? null;
}

function actionForEntry(entry: StatusEntry, staged: boolean): CommitChangeAction {
  if (entry.kind === "unmerged") return "conflict";
  if (entry.kind === "renamed" || entry.kind === "copied") return "rename";
  if (entry.kind === "untracked") return "add";

  const xy = entry.xy.length >= 2 ? entry.xy : `${entry.xy} `;
  const code = staged ? (xy[0] ?? " ") : (xy[1] ?? xy[0] ?? " ");
  if (code === "A" || code === "?") return "add";
  if (code === "D") return "delete";
  if (code === "R" || code === "C") return "rename";
  if (code === "U") return "conflict";
  return "update";
}

function summarizeEntries(
  entries: StatusEntry[],
  staged: boolean,
): CommitChangeSummary[] {
  return entries.map((entry) => ({
    path: entry.path,
    action: actionForEntry(entry, staged),
    scope: dirnameScope(entry.path),
  }));
}

/** One verb for the whole change set, like GitHub Desktop does. */
function pickVerb(files: CommitChangeSummary[]): string {
  if (files.every((file) => file.action === "add")) return "Add";
  if (files.every((file) => file.action === "delete")) return "Delete";
  if (files.every((file) => file.action === "rename")) return "Rename";
  return "Update";
}

function dirOf(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  parts.pop();
  return parts.join("/");
}

/** Deepest folder that holds every file, or null when they share nothing. */
function commonFolder(files: CommitChangeSummary[]): string | null {
  const dirs = files.map((file) => dirOf(file.path).split("/").filter(Boolean));
  const first = dirs[0];
  if (!first || first.length === 0) return null;
  let length = first.length;
  for (const dir of dirs.slice(1)) {
    let i = 0;
    while (i < length && i < dir.length && dir[i] === first[i]) i += 1;
    length = i;
  }
  if (length === 0) return null;
  return first.slice(0, length).join("/");
}

/**
 * Summary line in the GitHub Desktop style:
 * - one file → "Update App.tsx"
 * - many files in one folder → "Update 4 files in apps/desktop"
 * - many files across folders → "Update 12 files"
 */
function describeSubject(files: CommitChangeSummary[]): string {
  const verb = pickVerb(files);
  if (files.length === 1) return `${verb} ${basename(files[0]!.path)}`;
  const folder = commonFolder(files);
  if (folder) return `${verb} ${files.length} files in ${folder}`;
  return `${verb} ${files.length} files`;
}

/**
 * Build a short commit summary from the Changes column.
 * Prefers staged files; falls back to working-tree changes when nothing is staged.
 */
export function generateCommitMessage(
  grouped: GroupedStatusEntries,
): GeneratedCommitMessage | null {
  const staged = summarizeEntries(grouped.staged, true);
  const working = [
    ...summarizeEntries(grouped.unstaged, false),
    ...summarizeEntries(grouped.untracked, false),
    ...summarizeEntries(grouped.conflicted, false),
  ];

  const files = staged.length > 0 ? staged : working;
  if (files.length === 0) return null;

  const subject = describeSubject(files);
  const body = "";

  return {
    subject,
    body,
    full: subject,
    source: staged.length > 0 ? "staged" : "working",
    files,
  };
}
