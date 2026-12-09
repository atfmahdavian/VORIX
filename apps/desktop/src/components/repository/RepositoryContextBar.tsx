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
}: RepositoryContextBarProps) {
  const { t } = useTranslation();
  const localBranches = branches.filter((b) => !b.isRemote);
  const needsUpstream =
    Boolean(branch?.head) && !branch?.detached && !branch?.upstream;
  const ahead = branch && !branch.detached ? branch.ahead : 0;
  const behind = branch && !branch.detached ? branch.behind : 0;
  const toolMode = TOOL_MODES.includes(mode);

  const primarySync = (() => {
    if (needsUpstream) {
      return { label: t("common.publish"), onClick: onPublish, emphasize: true };
    }
    if (behind > 0 && ahead === 0) {
      return {
        label: `${t("common.pull")} ${behind}`,
        onClick: onPull,
        emphasize: true,
      };
    }
    if (ahead > 0) {
      return {
        label: `${t("common.push")} ${ahead}`,
        onClick: onPush,
        emphasize: true,
      };
    }
    return { label: t("common.fetch"), onClick: onFetch, emphasize: false };
  })();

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
    {
      id: "fetch",
      label: t("common.fetch"),
      disabled: busy,
      onSelect: onFetch,
    },
    {
      id: "pull",
      label: t("common.pull"),
      disabled: busy,
      onSelect: onPull,
    },
    {
      id: "push",
      label: needsUpstream ? t("common.publish") : t("common.push"),
      disabled: busy,
      onSelect: needsUpstream ? onPublish : onPush,
    },
    ...(onForcePush && ahead > 0 && !needsUpstream
      ? [
          {
            id: "force-push",
            label: `${t("common.push")}…`,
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
    <header className="flex shrink-0 flex-col border-b border-[var(--color-border)] bg-[var(--color-bg)]">
      <div className="flex min-h-10 items-center gap-2 px-3 py-1.5">
        <p
          className="min-w-0 truncate text-sm font-medium"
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

        <div className="ms-auto flex shrink-0 items-center gap-1.5" data-tour="tour-sync-actions">
          <Button
            size="sm"
            variant={primarySync.emphasize ? "secondary" : "ghost"}
            onClick={primarySync.onClick}
            disabled={busy}
            loading={busy}
          >
            {primarySync.label}
          </Button>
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
