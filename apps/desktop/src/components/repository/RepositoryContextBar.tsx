import { useTranslation } from "react-i18next";
import type { BranchStatus, GitBranch } from "@gitmanager/shared-types";
import { Button, Dropdown, Tabs } from "@gitmanager/ui";

export type RepositoryWorkspaceMode = "changes" | "history" | "branches" | "remotes";

const MODE_TAB_IDS: RepositoryWorkspaceMode[] = ["changes", "history", "branches", "remotes"];

export interface RepositoryContextBarProps {
  name: string;
  path: string | null;
  branch: BranchStatus | undefined;
  branches: GitBranch[];
  busy: boolean;
  error: string | null;
  mode: RepositoryWorkspaceMode;
  onModeChange: (mode: RepositoryWorkspaceMode) => void;
  onRefresh: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
  onPublish: () => void;
  onCheckout: (name: string) => void;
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
  branches,
  busy,
  error,
  mode,
  onModeChange,
  onRefresh,
  onFetch,
  onPull,
  onPush,
  onPublish,
  onCheckout,
}: RepositoryContextBarProps) {
  const { t } = useTranslation();
  const localBranches = branches.filter((b) => !b.isRemote);
  const needsUpstream =
    Boolean(branch?.head) && !branch?.detached && !branch?.upstream;
  const modeTabs = MODE_TAB_IDS.map((id) => ({
    id,
    label: t(`workspace.${id}`),
  }));

  return (
    <header className="flex shrink-0 flex-col border-b border-[var(--color-border)] bg-[var(--color-bg)]">
      <div className="flex min-h-10 flex-wrap items-center gap-2 px-3 py-1.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium" title={path ?? undefined}>
            {name}
          </p>
        </div>

        <Dropdown
          label={branchLabel(branch)}
          className="shrink-0"
          items={localBranches.map((b) => ({
            id: b.name,
            label: b.isCurrent ? `${b.name} · current` : b.name,
            disabled: b.isCurrent || busy,
            onSelect: () => onCheckout(b.name),
          }))}
        />

        <span className="shrink-0 forge-mono text-[11px] text-[var(--color-text-subtle)]">
          {branch && !branch.detached
            ? `${branch.ahead}↑ ${branch.behind}↓`
            : null}
        </span>

        <div className="ms-auto flex shrink-0 flex-wrap items-center gap-1">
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
          {needsUpstream ? (
            <Button size="sm" variant="secondary" onClick={onPublish} disabled={busy}>
              Publish
            </Button>
          ) : null}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-3 px-3 pb-2"
        data-tour="tour-repo-modes"
      >
        <Tabs
          items={modeTabs}
          value={mode}
          onChange={(id) => onModeChange(id as RepositoryWorkspaceMode)}
        />
        {error ? (
          <p className="min-w-0 flex-1 truncate text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </header>
  );
}
