import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { BranchStatus, GitBranch } from "@gitmanager/shared-types";
import { Button, Dropdown, Tabs } from "@gitmanager/ui";
import { SafeShipBadge } from "@/components/repository/SafeShipBadge";
import { computeSafeShip } from "@/lib/safe-ship";

export type RepositoryWorkspaceMode =
  | "changes"
  | "history"
  | "branches"
  | "remotes"
  | "tags"
  | "github";

const MODE_TAB_IDS: RepositoryWorkspaceMode[] = [
  "changes",
  "history",
  "branches",
  "remotes",
  "tags",
  "github",
];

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
  onForcePush?: () => void;
  onOpenInSystem?: (action: "reveal" | "terminal" | "editor") => void;
  onCheckout: (name: string) => void;
  /** Working tree / conflict signals for Safe Ship. */
  dirty?: boolean;
  conflictCount?: number;
  failingChecks?: number;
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
  onForcePush,
  onOpenInSystem,
  onCheckout,
  dirty = false,
  conflictCount = 0,
  failingChecks = 0,
}: RepositoryContextBarProps) {
  const { t } = useTranslation();
  const localBranches = branches.filter((b) => !b.isRemote);
  const needsUpstream =
    Boolean(branch?.head) && !branch?.detached && !branch?.upstream;
  const ahead = branch && !branch.detached ? branch.ahead : 0;
  const behind = branch && !branch.detached ? branch.behind : 0;
  const needsPush = ahead > 0 || needsUpstream;
  const modeTabs = MODE_TAB_IDS.map((id) => ({
    id,
    label: t(`workspace.${id}`),
  }));
  const safeShip = useMemo(
    () =>
      computeSafeShip({
        branch,
        dirty,
        conflictCount,
        failingChecks,
        needsPublish: needsUpstream,
      }),
    [branch, dirty, conflictCount, failingChecks, needsUpstream],
  );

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

        {branch && !branch.detached ? (
          <span
            className={
              needsPush || behind > 0
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-accent-muted)] px-2 py-0.5 forge-mono text-[11px] font-medium text-[var(--color-accent)]"
                : "shrink-0 forge-mono text-[11px] text-[var(--color-text-subtle)]"
            }
            title={
              needsUpstream
                ? "Branch is not on the remote yet"
                : ahead > 0
                  ? `${ahead} local commit${ahead === 1 ? "" : "s"} not pushed`
                  : undefined
            }
          >
            {ahead > 0 ? (
              <span>
                {ahead} ahead
              </span>
            ) : needsUpstream ? (
              <span>not published</span>
            ) : (
              <span>{ahead}↑</span>
            )}
            {behind > 0 ? <span>{behind} behind</span> : null}
          </span>
        ) : null}

        <div
          className="ms-auto flex shrink-0 flex-wrap items-center gap-1"
          data-tour="tour-sync-actions"
        >
          {(needsPush || behind > 0 || conflictCount > 0 || dirty) && (
            <SafeShipBadge ship={safeShip} />
          )}
          <Button size="sm" variant="ghost" onClick={onRefresh} loading={busy}>
            Refresh
          </Button>
          <Button size="sm" variant="ghost" onClick={onFetch} disabled={busy}>
            Fetch
          </Button>
          <Button size="sm" variant="ghost" onClick={onPull} disabled={busy}>
            Pull
          </Button>
          {needsUpstream ? (
            <Button size="sm" variant="secondary" onClick={onPublish} disabled={busy}>
              Publish branch
            </Button>
          ) : (
            <Button
              size="sm"
              variant={ahead > 0 ? "secondary" : "ghost"}
              onClick={onPush}
              disabled={busy}
              title={
                ahead > 0
                  ? `Push ${ahead} commit${ahead === 1 ? "" : "s"} to remote`
                  : undefined
              }
            >
              {ahead > 0 ? `Push ${ahead}` : "Push"}
            </Button>
          )}
          {onForcePush && ahead > 0 && !needsUpstream ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              title="git push --force-with-lease (safer than --force)"
              onClick={() => {
                if (
                  window.confirm(
                    "Force-push with lease? This rewrites the remote branch if nobody else pushed. Prefer a normal Push when you can.",
                  )
                ) {
                  onForcePush();
                }
              }}
            >
              Force push…
            </Button>
          ) : null}
          {onOpenInSystem ? (
            <Dropdown
              label="Open"
              className="shrink-0"
              items={[
                {
                  id: "reveal",
                  label: "Show in Finder",
                  onSelect: () => onOpenInSystem("reveal"),
                },
                {
                  id: "terminal",
                  label: "Open in Terminal",
                  onSelect: () => onOpenInSystem("terminal"),
                },
                {
                  id: "editor",
                  label: "Open in Editor",
                  onSelect: () => onOpenInSystem("editor"),
                },
              ]}
            />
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
