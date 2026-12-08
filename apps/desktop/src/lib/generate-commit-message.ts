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

const TYPE_RULES: Array<{ type: string; test: (path: string) => boolean }> = [
  {
    type: "test",
    test: (path) =>
      /(^|\/)(tests?|__tests__|e2e)\//i.test(path) || /\.(test|spec)\.[jt]sx?$/i.test(path),
  },
  {
    type: "docs",
    test: (path) =>
      /(^|\/)docs?\//i.test(path) ||
      /\.(md|mdx|rst|adoc)$/i.test(path) ||
      /(^|\/)README(\.|$)/i.test(path),
  },
  {
    type: "style",
    test: (path) =>
      /\.(css|scss|sass|less)$/i.test(path) ||
      /(tailwind|tokens)\.(css|ts)$/i.test(path),
  },
  {
    type: "ci",
    test: (path) =>
      /(^|\/)\.github\//i.test(path) ||
      /(^|\/)\.gitlab-ci/i.test(path) ||
      /(^|\/)(Dockerfile|docker-compose)/i.test(path),
  },
  {
    type: "build",
    test: (path) =>
      /(^|\/)(package\.json|pnpm-lock\.yaml|Cargo\.toml|Cargo\.lock|tsconfig.*\.json|vite\.config\.)/i.test(
        path,
      ),
  },
  {
    type: "chore",
    test: (path) =>
      /(^|\/)\.cursor\//i.test(path) ||
      /(^|\/)\.vscode\//i.test(path) ||
      /(^|\/)\.gitignore$/i.test(path),
  },
];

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

function pickType(files: CommitChangeSummary[]): string {
  if (files.every((file) => file.action === "conflict")) return "fix";
  if (files.every((file) => file.action === "delete")) return "chore";
  if (files.every((file) => file.action === "add")) {
    const typed = files.map((file) => TYPE_RULES.find((rule) => rule.test(file.path))?.type);
    if (typed.every((type) => type === "test")) return "test";
    if (typed.every((type) => type === "docs")) return "docs";
    return "feat";
  }

  const votes = new Map<string, number>();
  for (const file of files) {
    const match = TYPE_RULES.find((rule) => rule.test(file.path));
    const fallback =
      file.action === "delete"
        ? "chore"
        : /\.(ts|tsx|js|jsx|rs|py|go|java)$/i.test(file.path) ||
            /(^|\/)src\//i.test(file.path)
          ? "feat"
          : "chore";
    const type = match?.type ?? fallback;
    votes.set(type, (votes.get(type) ?? 0) + 1);
  }
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (!top) return "chore";
  if (top[0] === "chore" && (votes.get("feat") ?? 0) > 0) return "feat";
  return top[0];
}

function pickScope(files: CommitChangeSummary[]): string | null {
  const votes = new Map<string, number>();
  for (const file of files) {
    if (!file.scope) continue;
    votes.set(file.scope, (votes.get(file.scope) ?? 0) + 1);
  }
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked[0]) return null;
  if (ranked.length > 1 && ranked[0][1] === ranked[1]?.[1]) return null;
  return ranked[0][0];
}

function describeSubject(files: CommitChangeSummary[]): string {
  if (files.length === 1) {
    const file = files[0]!;
    const name = basename(file.path);
    if (file.action === "add") return `add ${name}`;
    if (file.action === "delete") return `remove ${name}`;
    if (file.action === "rename") return `rename ${name}`;
    if (file.action === "conflict") return `resolve conflicts in ${name}`;
    return `update ${name}`;
  }

  const adds = files.filter((f) => f.action === "add").length;
  const deletes = files.filter((f) => f.action === "delete").length;
  const updates = files.filter((f) => f.action === "update" || f.action === "rename").length;
  const scopes = [...new Set(files.map((f) => f.scope).filter(Boolean))];

  if (scopes.length === 1 && scopes[0]) {
    return `update ${scopes[0]} (${files.length} files)`;
  }
  if (adds && !deletes && !updates) return `add ${adds} files`;
  if (deletes && !adds && !updates) return `remove ${deletes} files`;
  if (updates && !adds && !deletes) return `update ${updates} files`;
  return `update ${files.length} files`;
}

function formatBody(files: CommitChangeSummary[]): string {
  const lines = files.slice(0, 12).map((file) => {
    const verb =
      file.action === "add"
        ? "add"
        : file.action === "delete"
          ? "remove"
          : file.action === "rename"
            ? "rename"
            : file.action === "conflict"
              ? "fix"
              : "update";
    return `- ${verb} ${file.path}`;
  });
  if (files.length > 12) {
    lines.push(`- …and ${files.length - 12} more`);
  }
  return lines.join("\n");
}

/**
 * Build a conventional-ish commit message from the Changes column.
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

  const type = pickType(files);
  const scope = pickScope(files);
  const summary = describeSubject(files);
  const subject = scope ? `${type}(${scope}): ${summary}` : `${type}: ${summary}`;
  const body = formatBody(files);
  const full = `${subject}\n\n${body}`;

  return {
    subject,
    body,
    full,
    source: staged.length > 0 ? "staged" : "working",
    files,
  };
}
