import { useState, type ReactNode } from "react";
import type { FileDiff } from "@gitmanager/shared-types";
import { Button, Dialog, LoadingState, Tabs } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { FileChangeList } from "@/components/repository/FileChangeList";
import type { GroupedStatusEntries } from "@/lib/repository-status";

export interface ChangesWorkspaceProps {
  loading: boolean;
  grouped: GroupedStatusEntries;
  selectedPath: string | null;
  onSelectPath: (
    path: string,
    bucket: "staged" | "unstaged" | "untracked" | "conflicted",
  ) => void;
  diffKind: "staged" | "unstaged";
  onDiffKindChange: (kind: "staged" | "unstaged") => void;
  sideBySide: boolean;
  onSideBySideChange: (value: boolean) => void;
  diff: FileDiff | undefined;
  diffLoading: boolean;
  diffError: string | null;
  commitMessage: string;
  amend: boolean;
  onCommitMessage: (value: string) => void;
  onAmend: (value: boolean) => void;
  commitDisabled: boolean;
  commitHint?: string;
  stagedCount: number;
  onCommit: () => void;
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onDiscardAllUnstaged: () => void;
  onDiscardPaths: (paths: string[]) => void;
  busy: boolean;
}

export function ChangesWorkspace({
  loading,
  grouped,
  selectedPath,
  onSelectPath,
  diffKind,
  onDiffKindChange,
  sideBySide,
  onSideBySideChange,
  diff,
  diffLoading,
  diffError,
  commitMessage,
  amend,
  onCommitMessage,
  onAmend,
  commitDisabled,
  commitHint,
  stagedCount,
  onCommit,
  onStage,
  onStageAll,
  onUnstage,
  onUnstageAll,
  onDiscardAllUnstaged,
  onDiscardPaths,
  busy,
}: ChangesWorkspaceProps) {
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  const [discardPaths, setDiscardPaths] = useState<string[] | null>(null);

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading changes…" />
      </section>
    );
  }

  return (
    <section className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)_minmax(16rem,20rem)]">
      <WorkspacePane className="min-h-48 lg:min-h-0">
        <FileChangeList
          grouped={grouped}
          selectedPath={selectedPath}
          onSelect={onSelectPath}
          onStage={onStage}
          onStageAll={onStageAll}
          onUnstage={onUnstage}
          onUnstageAll={onUnstageAll}
          onDiscardPaths={(paths) => setDiscardPaths(paths)}
          onRequestDiscardAll={() => setConfirmDiscardAll(true)}
          busy={busy}
        />
      </WorkspacePane>

      <WorkspacePane className="flex min-h-64 flex-col lg:min-h-0">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-2 py-1.5">
          <Tabs
            items={[
              { id: "unstaged", label: "Unstaged" },
              { id: "staged", label: "Staged" },
            ]}
            value={diffKind}
            onChange={(id) => onDiffKindChange(id as "staged" | "unstaged")}
          />
          <Button
            size="sm"
            variant={sideBySide ? "secondary" : "ghost"}
            onClick={() => onSideBySideChange(!sideBySide)}
          >
            Split adds/deletes
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <DiffViewer
            diff={diff}
            isLoading={diffLoading}
            error={diffError}
            sideBySide={sideBySide}
          />
        </div>
      </WorkspacePane>

      <WorkspacePane className="min-h-48 lg:min-h-0" last>
        <div className="flex h-full flex-col p-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-[var(--color-text)]">Commit</p>
            <p className="text-[11px] text-[var(--color-text-subtle)]">
              {stagedCount} staged
            </p>
          </div>
          <textarea
            className="mt-2 min-h-[7rem] flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 text-sm leading-5 text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
            value={commitMessage}
            onChange={(e) => onCommitMessage(e.target.value)}
            placeholder="Commit message"
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !commitDisabled) {
                event.preventDefault();
                onCommit();
              }
            }}
          />
          <label className="mt-2 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={amend}
              onChange={(e) => onAmend(e.target.checked)}
            />
            Amend last commit
          </label>
          {commitHint ? (
            <p className="mt-1 text-xs text-[var(--color-danger)]">{commitHint}</p>
          ) : (
            <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
              Only staged files are committed. ⌘Enter
            </p>
          )}
          <Button
            className="mt-3"
            onClick={onCommit}
            disabled={commitDisabled}
            loading={busy}
          >
            Commit
          </Button>
        </div>
      </WorkspacePane>

      <Dialog
        open={confirmDiscardAll}
        title="Discard all unstaged changes?"
        description="Restores tracked files to HEAD. Untracked files are not removed."
        onClose={() => setConfirmDiscardAll(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDiscardAll(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmDiscardAll(false);
                onDiscardAllUnstaged();
              }}
            >
              Discard all unstaged
            </Button>
          </>
        }
      />

      <Dialog
        open={discardPaths !== null}
        title="Discard changes?"
        description={
          discardPaths?.length === 1
            ? `Restore ${discardPaths[0]} to HEAD?`
            : `Discard changes in ${discardPaths?.length ?? 0} files?`
        }
        onClose={() => setDiscardPaths(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDiscardPaths(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (discardPaths) onDiscardPaths(discardPaths);
                setDiscardPaths(null);
              }}
            >
              Discard
            </Button>
          </>
        }
      />
    </section>
  );
}

function WorkspacePane({
  children,
  className = "",
  last,
}: {
  children: ReactNode;
  className?: string;
  last?: boolean;
}) {
  return (
    <div
      className={`forge-pane flex flex-col overflow-hidden ${last ? "border-r-0" : ""} ${className}`}
    >
      {children}
    </div>
  );
}