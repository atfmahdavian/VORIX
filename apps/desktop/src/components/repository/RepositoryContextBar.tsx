import type { BranchStatus } from "@gitmanager/shared-types";
import { Button, Tabs } from "@gitmanager/ui";

export type RepositoryWorkspaceMode = "changes" | "history" | "branches" | "remotes";

const MODE_TABS: { id: RepositoryWorkspaceMode; label: string }[] = [
  { id: "changes", label: "Changes" },
  { id: "history", label: "History" },
  { id: "branches", label: "Branches" },
  { id: "remotes", label: "Remotes" },
];

export interface RepositoryContextBarProps {
  name: string;
  path: string | null;
  branch: BranchStatus | undefined;
  busy: boolean;
  error: string | null;
  mode: RepositoryWorkspaceMode;
  onModeChange: (mode: RepositoryWorkspaceMode) => void;
  onRefresh: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
}

function branchLabel(branch: BranchStatus | undefined): string {
  if (!branch) return "—";
  if (branch.detached) return "(detached)";
  return branch.head ?? "—";
}

export function RepositoryContextBar({
  name,
  path,
  branch,
  busy,
  error,
  mode,
  onModeChange,
  onRefresh,
  onFetch,
  onPull,
  onPush,
}: RepositoryContextBarProps) {
  return (
    <header className="flex shrink-0 flex-col border-b border-[var(--color-border)] bg-[var(--color-bg)]">
      <div className="flex h-10 items-center gap-3 px-3">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium">{name}</span>
            {path ? (
              <span className="hidden truncate forge-mono text-[11px] text-[var(--color-text-subtle)] sm:inline">
                {path}
              </span>
            ) : null}
          </div>
        </div>
        <span className="shrink-0 forge-mono text-[11px] text-[var(--color-text-muted)]">
          {branchLabel(branch)}
          {branch && !branch.detached
            ? ` · ${branch.ahead}↑ ${branch.behind}↓`
            : null}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <Button size="sm" variant="ghost" onClick={onRefresh} loading={busy}>
            Refresh
          </Button>
          <Button size="sm" variant="ghost" onClick={onFetch} disabled={busy}>
            Fetch
          </Button>
          <Button size="sm" variant="ghost" onClick={onPull} disabled={busy}>
            Pull
          </Button>
          <Button size="sm" variant="ghost" onClick={onPush} disabled={busy}>
            Push
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-[var(--color-border)] px-3 py-1.5">
        <Tabs
          items={MODE_TABS}
          value={mode}
          onChange={(id) => onModeChange(id as RepositoryWorkspaceMode)}
        />
      </div>
      {error ? (
        <p className="border-t border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </header>
  );
}