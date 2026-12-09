import { useTranslation } from "react-i18next";
import type { BranchStatus, GitBranch } from "@gitmanager/shared-types";
import { Button, Dropdown, Tabs, cn } from "@gitmanager/ui";

export type RepositoryWorkspaceMode =
  | "changes"
  | "history"
  | "branches"
  | "remotes"
  | "tags"
  | "github";

const PRIMARY_MODES: RepositoryWorkspaceMode[] = ["changes", "history"];
const TOOL_MODES: RepositoryWorkspaceMode[] = [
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
  const toolMode = TOOL_MODES.includes(mode);

  const emphasizePull = behind > 0;
  const emphasizePush = ahead > 0 || needsUpstream;
  /** Fetch stays bold whenever there is nothing more urgent. */
  const emphasizeFetch = !emphasizePull && !emphasizePush;

  const overflowItems = [
    ...TOOL_MODES.map((id, index) => ({
      id: `mode-${id}`,
      label: t(`workspace.${id}`),
      hint: t("common.openView"),
      separatorBefore: index === 0,
      onSelect: () => onModeChange(id),
    })),
    {
      id: "refresh",
      label: t("common.refresh"),
      separatorBefore: true,
      disabled: busy,
      onSelect: onRefresh,
    },
    ...(onForcePush && ahead > 0 && !needsUpstream
      ? [
          {
            id: "force-push",
            label: "Force push…",
            hint: "push --force-with-lease",
            disabled: busy,
            danger: true,
            separatorBefore: true,
            onSelect: () => {
              if (
                window.confirm(
                  "Force-push with lease? Prefer a normal Push when you can.",
                )
              ) {
                onForcePush();
              }
            },
          },
        ]
      : []),
    ...(onOpenInSystem
      ? [
          {
            id: "reveal",
            label: t("library.showInFinder"),
            separatorBefore: true,
            onSelect: () => onOpenInSystem("reveal"),
          },
          {
            id: "terminal",
            label: t("library.openTerminal"),
            onSelect: () => onOpenInSystem("terminal"),
          },
          {
            id: "editor",
            label: t("library.openEditor"),
            onSelect: () => onOpenInSystem("editor"),
          },
        ]
      : []),
  ];

  return (
    <header className="gm-glass-chrome flex shrink-0 flex-col border-b">
      <div className="flex min-h-10 items-center gap-2 px-3 py-1.5">
        <p
          className="min-w-0 truncate text-sm font-semibold tracking-tight"
          title={path ?? undefined}
        >
          {name}
        </p>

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

        {(dirty || conflictCount > 0 || ahead > 0 || behind > 0 || failingChecks > 0) && (
          <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
            {conflictCount > 0 ? (
              <span className="rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-danger)]">
                {conflictCount} conflict{conflictCount === 1 ? "" : "s"}
              </span>
            ) : dirty ? (
              <span className="rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-warning)_14%,transparent)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
                dirty
              </span>
            ) : null}
            {behind > 0 ? (
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 forge-mono text-[10px] text-[var(--color-neon)]">
                ↓{behind}
              </span>
            ) : null}
            {ahead > 0 ? (
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 forge-mono text-[10px] text-[var(--color-accent)]">
                ↑{ahead}
              </span>
            ) : null}
            {failingChecks > 0 ? (
              <span className="rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] px-1.5 py-0.5 text-[10px] text-[var(--color-danger)]">
                CI {failingChecks}
              </span>
            ) : null}
          </div>
        )}

        <div
          className="ms-auto flex shrink-0 items-center gap-1"
          data-tour="tour-sync-actions"
        >
          <div
            className="gm-sync-cluster inline-flex items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]/70 p-0.5 shadow-[var(--shadow-sm)]"
            role="group"
            aria-label="Remote sync"
          >
            <Button
              size="sm"
              variant={emphasizeFetch ? "primary" : "ghost"}
              className={cn(
                "min-w-[4.25rem] font-semibold",
                emphasizeFetch && "shadow-[var(--shadow-sm)]",
              )}
              onClick={onFetch}
              disabled={busy}
              title={t("common.fetch")}
            >
              {t("common.fetch")}
            </Button>
            <Button
              size="sm"
              variant={emphasizePull ? "primary" : "ghost"}
              className={cn(
                "min-w-[4.25rem] font-semibold",
                emphasizePull && "shadow-[var(--shadow-sm)]",
              )}
              onClick={onPull}
              disabled={busy}
              title={
                behind > 0
                  ? `${t("common.pull")} · ${behind} behind`
                  : t("common.pull")
              }
            >
              {t("common.pull")}
              {behind > 0 ? (
                <span className="ms-1 forge-mono text-[10px] opacity-90">
                  {behind}
                </span>
              ) : null}
            </Button>
            <Button
              size="sm"
              variant={emphasizePush ? "primary" : "ghost"}
              className={cn(
                "min-w-[4.25rem] font-semibold",
                emphasizePush && "shadow-[var(--shadow-sm)]",
              )}
              onClick={needsUpstream ? onPublish : onPush}
              disabled={busy}
              title={
                needsUpstream
                  ? t("common.publish")
                  : ahead > 0
                    ? `${t("common.push")} · ${ahead} ahead`
                    : t("common.push")
              }
            >
              {needsUpstream ? t("common.publish") : t("common.push")}
              {!needsUpstream && ahead > 0 ? (
                <span className="ms-1 forge-mono text-[10px] opacity-90">
                  {ahead}
                </span>
              ) : null}
            </Button>
          </div>
          <Dropdown
            label="⋯"
            ariaLabel="More actions and views"
            align="end"
            items={overflowItems}
          />
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-2 px-3 pb-2"
        data-tour="tour-repo-modes"
      >
        <Tabs
          items={PRIMARY_MODES.map((id) => ({
            id,
            label: t(`workspace.${id}`),
          }))}
          value={PRIMARY_MODES.includes(mode) ? mode : ""}
          onChange={(id) => onModeChange(id as RepositoryWorkspaceMode)}
        />
        {toolMode ? (
          <span
            className={cn(
              "inline-flex h-7 items-center rounded-[var(--radius-sm)] bg-[var(--color-accent-muted)] px-2 text-xs font-medium text-[var(--color-accent)]",
            )}
          >
            {t(`workspace.${mode}`)}
          </span>
        ) : null}
        {error ? (
          <p className="min-w-0 flex-1 truncate text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </header>
  );
}
