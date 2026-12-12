import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  BlameSummary,
  CommitSummary,
  FileDiff,
  FilePreview,
  StashEntry,
} from "@gitmanager/shared-types";
import { Button, Dialog, LoadingState, cn } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { FileChangeList } from "@/components/repository/FileChangeList";
import {
  StashPanel,
  type StashCreateOptions,
} from "@/components/repository/StashPanel";
import { UnpushedCommitsPanel } from "@/components/repository/UnpushedCommitsPanel";
import { ResizableColumns } from "@/components/shell/ResizableColumns";
import { generateCommitMessage } from "@/lib/generate-commit-message";
import {
  applyConventionalType,
  CONVENTIONAL_TYPES,
  isProtectedBranch,
} from "@/lib/protect-branch";
import { isPathLocked } from "@/lib/locked-paths";
import type { GroupedStatusEntries } from "@/lib/repository-status";
import type { TodoHit } from "@/lib/todo-scan";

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
  /** True when the message itself is invalid (empty, etc.). */
  messageInvalid?: boolean;
  commitHint?: string;
  stagedCount: number;
  branchName?: string | null;
  /** Local commits not yet on the remote. */
  aheadCount?: number;
  needsPublish?: boolean;
  unpushedCommits?: CommitSummary[];
  unpushedLoading?: boolean;
  onPush?: () => void;
  onPublish?: () => void;
  onUndoUnpushedCount?: (count: number) => void;
  onOpenUnpushedCommit?: (hash: string) => void;
  onCommit: () => void;
  /** Stage every change, then commit — for the common “commit everything” path. */
  onStageAllAndCommit?: () => void;
  /** Commit (staging all if needed) then push/publish in one step. */
  onCommitAndPush?: () => void;
  canUndoLastCommit?: boolean;
  onUndoLastCommit?: () => void;
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onStageHunk?: (patch: string) => void;
  onUnstageHunk?: (patch: string) => void;
  onDiscardAllUnstaged: () => void;
  onDiscardPaths: (paths: string[]) => void;
  onResolveOurs?: (paths: string[]) => void;
  onResolveTheirs?: (paths: string[]) => void;
  onIgnorePaths?: (patterns: string[], paths: string[]) => void;
  onEditGitignore?: () => void;
  onRevealPath?: (path: string) => void;
  onOpenPathInEditor?: (path: string) => void;
  lockedPaths?: string[];
  onLockPaths?: (paths: string[]) => void;
  onUnlockPaths?: (paths: string[]) => void;
  /** Optional Co-authored-by lines appended to the commit message. */
  coAuthors?: string;
  onCoAuthors?: (value: string) => void;
  canAmendSafely?: boolean;
  filePreview?: FilePreview | null;
  filePreviewLoading?: boolean;
  busy: boolean;
  stashes?: StashEntry[];
  stashesLoading?: boolean;
  onStash?: (message: string, options?: StashCreateOptions) => void;
  onStashApply?: (stashRef: string) => void;
  onStashPop?: (stashRef: string) => void;
  onStashDrop?: (stashRef: string) => void;
  /** New TODOs/FIXMEs in the selected diff. */
  todoHits?: TodoHit[];
  /** Commits since last open (since-you-left). */
  sinceYouLeft?: CommitSummary[];
  sinceYouLeftLoading?: boolean;
  onOpenSinceCommit?: (hash: string) => void;
  blame?: BlameSummary | null;
  blameLoading?: boolean;
  onLoadBlame?: () => void;
  repositoryId?: string | null;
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
  messageInvalid = false,
  commitHint,
  stagedCount,
  branchName,
  aheadCount = 0,
  needsPublish = false,
  unpushedCommits = [],
  unpushedLoading = false,
  onPush,
  onPublish,
  onUndoUnpushedCount,
  onOpenUnpushedCommit,
  onCommit,
  onStageAllAndCommit,
  onCommitAndPush,
  canUndoLastCommit = false,
  onUndoLastCommit,
  onStage,
  onStageAll,
  onUnstage,
  onUnstageAll,
  onStageHunk,
  onUnstageHunk,
  onDiscardAllUnstaged,
  onDiscardPaths,
  onResolveOurs,
  onResolveTheirs,
  onIgnorePaths,
  onEditGitignore,
  onRevealPath,
  onOpenPathInEditor,
  lockedPaths = [],
  onLockPaths,
  onUnlockPaths,
  coAuthors = "",
  onCoAuthors,
  canAmendSafely = true,
  filePreview = null,
  filePreviewLoading = false,
  busy,
  stashes = [],
  stashesLoading = false,
  onStash,
  onStashApply,
  onStashPop,
  onStashDrop,
  todoHits = [],
  sinceYouLeft = [],
  sinceYouLeftLoading = false,
  onOpenSinceCommit,
  blame = null,
  blameLoading = false,
  onLoadBlame,
  repositoryId = null,
}: ChangesWorkspaceProps) {
  const { t } = useTranslation();
  const onProtectedBranch = isProtectedBranch(branchName);
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  const [discardPaths, setDiscardPaths] = useState<string[] | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  const subjectLine = commitMessage.split("\n")[0] ?? "";
  const subjectLen = subjectLine.trimEnd().length;
  const unstagedCount = grouped.unstaged.length + grouped.untracked.length;
  const unlockedPendingCount = useMemo(() => {
    const locked = new Set(lockedPaths);
    const paths = new Set<string>();
    for (const entry of [...grouped.unstaged, ...grouped.untracked]) {
      if (!isPathLocked(locked, entry.path)) paths.add(entry.path);
    }
    return paths.size;
  }, [grouped.unstaged, grouped.untracked, lockedPaths]);
  const conflictCount = grouped.conflicted.length;
  const changedCount = stagedCount + unstagedCount + conflictCount;
  const hasMessage = commitMessage.trim().length > 0;
  const canCommitStaged =
    !busy && !messageInvalid && hasMessage && (stagedCount > 0 || amend) && conflictCount === 0;
  const commitTarget =
    branchName && branchName.trim()
      ? `Commit to ${branchName}`
      : "Commit";
  const primaryCommitLabel = amend
    ? "Amend commit"
    : stagedCount > 0
      ? `${commitTarget} · ${stagedCount}`
      : commitTarget;
  const primaryCommitHint =
    stagedCount === 0 && unstagedCount > 0 && !amend
      ? "Select files with the checkboxes, then commit"
      : stagedCount > 0
        ? `${stagedCount} selected file${stagedCount === 1 ? "" : "s"} will be committed`
        : undefined;
  const canShip =
    Boolean(onCommitAndPush) && !amend && conflictCount === 0 && canCommitStaged;
  const shipLabel = needsPublish ? "Commit & Publish" : "Commit & Push";
  const includedPreview = useMemo(() => {
    const paths = new Set(grouped.staged.map((entry) => entry.path));
    return [...paths].slice(0, 8);
  }, [grouped.staged]);

  const preview = useMemo(() => generateCommitMessage(grouped), [grouped]);

  const handleSuggestMessage = () => {
    const generated = generateCommitMessage(grouped);
    if (!generated) return;
    onCommitMessage(generated.full);
  };

  const runPrimaryCommit = () => {
    onCommit();
  };

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label={t("common.loading")} />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ResizableColumns
        storageKey="changes"
        className="min-h-0 flex-1"
        panes={[
          {
            id: "files",
            defaultSize: 280,
            minSize: 200,
            maxSize: 480,
            children: (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="min-h-0 flex-1 overflow-hidden">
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
                    onResolveOurs={onResolveOurs}
                    onResolveTheirs={onResolveTheirs}
                    onIgnorePaths={onIgnorePaths}
                    onRevealPath={onRevealPath}
                    onOpenPathInEditor={onOpenPathInEditor}
                    lockedPaths={lockedPaths}
                    onLockPaths={onLockPaths}
                    onUnlockPaths={onUnlockPaths}
                    onEditGitignore={onEditGitignore}
                    busy={busy}
                  />
                </div>
                {onStash &&
                onStashApply &&
                onStashPop &&
                onStashDrop &&
                (stashes.length > 0 || (changedCount > 0 && conflictCount === 0)) ? (
                  <StashPanel
                    repositoryId={repositoryId}
                    stashes={stashes}
                    loading={stashesLoading}
                    busy={busy}
                    canStash={changedCount > 0 && conflictCount === 0}
                    currentBranch={branchName}
                    onStash={onStash}
                    onApply={onStashApply}
                    onPop={onStashPop}
                    onDrop={onStashDrop}
                  />
                ) : null}
              </div>
            ),
          },
          {
            id: "diff",
            defaultSize: 480,
            flex: true,
            minSize: 240,
            children: (
              <div data-tour="tour-diff-panel" className="flex h-full min-h-0 flex-col">
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-2.5 py-1.5">
                  {selectedPath ? (
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      <span className="text-micro text-[var(--color-text-muted)]">
                        {diffKind === "staged" ? "Staged diff" : "Working tree"}
                      </span>
                      {(() => {
                        const inStaged = grouped.staged.some((e) => e.path === selectedPath);
                        const inWorktree =
                          grouped.unstaged.some((e) => e.path === selectedPath) ||
                          grouped.untracked.some((e) => e.path === selectedPath) ||
                          grouped.conflicted.some((e) => e.path === selectedPath);
                        if (!inStaged || !inWorktree) return null;
                        return (
                          <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--color-border)] p-0.5">
                            <button
                              type="button"
                              className={cn(
                                "rounded-[calc(var(--radius-sm)-1px)] px-1.5 py-0.5 text-micro",
                                diffKind === "unstaged"
                                  ? "bg-[var(--color-selection)] text-[var(--color-text)]"
                                  : "text-[var(--color-text-subtle)] hover:text-[var(--color-text)]",
                              )}
                              onClick={() => onDiffKindChange("unstaged")}
                            >
                              Working tree
                            </button>
                            <button
                              type="button"
                              className={cn(
                                "rounded-[calc(var(--radius-sm)-1px)] px-1.5 py-0.5 text-micro",
                                diffKind === "staged"
                                  ? "bg-[var(--color-selection)] text-[var(--color-text)]"
                                  : "text-[var(--color-text-subtle)] hover:text-[var(--color-text)]",
                              )}
                              onClick={() => onDiffKindChange("staged")}
                            >
                              Staged
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <span className="flex-1 text-micro text-[var(--color-text-subtle)]">
                      Select a file to review its diff
                    </span>
                  )}
                  <div className="ms-auto flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onSideBySideChange(!sideBySide)}
                    >
                      {sideBySide ? "Inline" : "Split"}
                    </Button>
                    {(todoHits.length > 0 || Boolean(selectedPath && onLoadBlame)) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowExtras((v) => !v)}
                      >
                        {showExtras ? "Less" : "More"}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <DiffViewer
                    diff={diff}
                    isLoading={diffLoading}
                    error={diffError}
                    sideBySide={sideBySide}
                    filePreview={filePreview}
                    filePreviewLoading={filePreviewLoading}
                    stagingMode={diffKind}
                    busy={busy}
                    onStageHunk={onStageHunk}
                    onUnstageHunk={onUnstageHunk}
                    repositoryId={repositoryId}
                  />
                  {(todoHits.length > 0 || selectedPath) && showExtras ? (
                    <div className="shrink-0 space-y-2 border-t border-[var(--color-border)] px-3 py-2">
                      {todoHits.length > 0 ? (
                        <div>
                          <p className="text-micro font-medium text-[var(--color-warning)]">
                            {todoHits.length} TODO/FIXME in this diff
                          </p>
                          <ul className="mt-1 space-y-0.5">
                            {todoHits.slice(0, 4).map((hit, index) => (
                              <li
                                key={`${hit.kind}-${index}`}
                                className="truncate forge-mono text-micro text-[var(--color-text-muted)]"
                              >
                                <span className="text-[var(--color-warning)]">{hit.kind}</span>{" "}
                                {hit.text || hit.line}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {selectedPath && onLoadBlame ? (
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-micro text-[var(--color-text-muted)]">Blame</p>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy || blameLoading}
                              loading={blameLoading}
                              onClick={onLoadBlame}
                            >
                              Load
                            </Button>
                          </div>
                          {blame ? (
                            <ul className="mt-1 space-y-0.5 text-micro text-[var(--color-text-muted)]">
                              {blame.authors.map((author) => (
                                <li key={`${author.email}-${author.name}`}>
                                  {author.name} · {author.lines}/{blame.totalLines}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ),
          },
          {
            id: "commit",
            defaultSize: 320,
            minSize: 260,
            maxSize: 520,
            children: (
              <div
                data-tour="tour-commit-panel"
                className="flex h-full flex-col overflow-hidden"
              >
                <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-3">
                  {conflictCount > 0 ? (
                    <p className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] px-2.5 py-2 text-micro text-[var(--color-danger)]">
                      Resolve conflicts, then stage and commit.
                    </p>
                  ) : null}

                  {changedCount === 0 && !amend ? (
                    <div className="flex min-h-0 flex-1 flex-col justify-center gap-3">
                      <p className="text-sm text-[var(--color-text-muted)]">
                        No local changes.
                      </p>
                      {needsPublish && onPublish ? (
                        <Button disabled={busy} onClick={onPublish}>
                          Publish branch
                        </Button>
                      ) : aheadCount > 0 && onPush ? (
                        <Button disabled={busy} onClick={onPush}>
                          Push {aheadCount}
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="vorix-commit-message"
                          className="text-micro font-medium text-[var(--color-text-muted)]"
                        >
                          Summary
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-1.5 py-0.5 text-micro font-medium text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-50"
                            disabled={busy || changedCount === 0}
                            title={t("common.suggestHint")}
                            onClick={handleSuggestMessage}
                          >
                            {t("common.suggest")}
                          </button>
                          <span
                            className={cn(
                              "forge-mono text-micro",
                              subjectLen > 72
                                ? "text-[var(--color-warning)]"
                                : "text-[var(--color-text-subtle)]",
                            )}
                          >
                            {subjectLen}
                          </span>
                        </div>
                      </div>
                      <textarea
                        id="vorix-commit-message"
                        className="gm-field min-h-[8rem] flex-1 resize-none py-2 text-sm leading-5"
                        value={commitMessage}
                        onChange={(e) => onCommitMessage(e.target.value)}
                        placeholder="Describe your change…"
                        disabled={changedCount === 0 && !amend}
                        onKeyDown={(event) => {
                          if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") {
                            return;
                          }
                          event.preventDefault();
                          if (canShip && onCommitAndPush) {
                            onCommitAndPush();
                            return;
                          }
                          if (canCommitStaged) runPrimaryCommit();
                        }}
                      />
                    </div>
                  )}

                  {onProtectedBranch && changedCount > 0 ? (
                    <p className="text-micro text-[var(--color-warning)]">
                      On protected branch <span className="font-medium">{branchName}</span>
                    </p>
                  ) : null}

                  {commitHint && messageInvalid ? (
                    <p className="text-xs text-[var(--color-danger)]">{commitHint}</p>
                  ) : null}

                  {showAdvanced &&
                  (aheadCount > 0 || unpushedCommits.length > 0) &&
                  onUndoUnpushedCount ? (
                    <UnpushedCommitsPanel
                      commits={unpushedCommits}
                      loading={unpushedLoading}
                      busy={busy}
                      branchName={branchName}
                      onPush={onPush}
                      onUndoLast={() => onUndoUnpushedCount(1)}
                      onUndoCount={onUndoUnpushedCount}
                      onOpenCommit={onOpenUnpushedCommit}
                    />
                  ) : null}

                  {showAdvanced && (sinceYouLeftLoading || sinceYouLeft.length > 0) ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-2">
                      <p className="text-micro font-medium text-[var(--color-text)]">
                        Since you left
                      </p>
                      {sinceYouLeftLoading ? (
                        <p className="mt-1 text-micro text-[var(--color-text-subtle)]">Loading…</p>
                      ) : (
                        <ul className="mt-1.5 space-y-1">
                          {sinceYouLeft.slice(0, 4).map((commit) => (
                            <li key={commit.hash}>
                              <button
                                type="button"
                                className="flex w-full items-center justify-between gap-2 text-start text-micro hover:text-[var(--color-accent)]"
                                onClick={() => onOpenSinceCommit?.(commit.hash)}
                              >
                                <span className="min-w-0 truncate">{commit.subject}</span>
                                <span className="shrink-0 forge-mono text-[var(--color-text-subtle)]">
                                  {commit.shortHash}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  {(changedCount > 0 || amend) && (
                    <div className="mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                      {stagedCount > 0 ? (
                        <div className="gm-glass-chip rounded-[var(--radius-md)] px-2.5 py-2">
                          <p className="text-micro font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                            In this commit · {stagedCount}
                          </p>
                          <ul className="mt-1.5 flex flex-wrap gap-1">
                            {includedPreview.map((path) => (
                              <li
                                key={path}
                                className="max-w-[9.5rem] truncate rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] px-1.5 py-0.5 forge-mono text-micro text-[var(--color-accent)]"
                                title={path}
                              >
                                {path.split(/[/\\]/).at(-1)}
                              </li>
                            ))}
                            {stagedCount > includedPreview.length ? (
                              <li className="px-1 py-0.5 text-micro text-[var(--color-text-subtle)]">
                                +{stagedCount - includedPreview.length} more
                              </li>
                            ) : null}
                          </ul>
                        </div>
                      ) : unstagedCount > 0 && !amend ? (
                        <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-2.5 py-2 text-micro leading-relaxed text-[var(--color-text-muted)]">
                          Tick files on the left to choose what goes into this commit.
                          Unticked files stay out.
                        </p>
                      ) : null}

                      <Button
                        disabled={!canCommitStaged && !canShip}
                        loading={busy}
                        onClick={() => {
                          if (canShip && onCommitAndPush) onCommitAndPush();
                          else runPrimaryCommit();
                        }}
                        title={
                          conflictCount > 0
                            ? "Resolve conflicts first"
                            : !hasMessage
                              ? "Write a commit message"
                              : stagedCount === 0 && !amend
                                ? "Select at least one file"
                                : canShip
                                  ? primaryCommitHint
                                    ? `${primaryCommitHint}, then ${needsPublish ? "publish" : "push"}`
                                    : shipLabel
                                  : primaryCommitHint
                        }
                      >
                        {canShip
                          ? `${shipLabel}${stagedCount > 0 ? ` · ${stagedCount}` : ""}`
                          : primaryCommitLabel}
                      </Button>

                      {canShip ? (
                        <button
                          type="button"
                          className="text-center text-micro text-[var(--color-text-subtle)] hover:text-[var(--color-text-muted)]"
                          disabled={!canCommitStaged || busy}
                          onClick={runPrimaryCommit}
                        >
                          Commit without pushing
                        </button>
                      ) : null}

                      {stagedCount === 0 &&
                      unlockedPendingCount > 0 &&
                      !amend &&
                      onStageAllAndCommit &&
                      hasMessage &&
                      !messageInvalid &&
                      conflictCount === 0 ? (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={onStageAllAndCommit}
                          title="Include every unlocked file, then commit"
                        >
                          Select all & commit · {unlockedPendingCount}
                        </Button>
                      ) : null}

                      {lockedPaths.length > 0 ? (
                        <div className="gm-glass-chip flex items-start justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5">
                          <p className="text-micro leading-relaxed text-[var(--color-text-muted)]">
                            {lockedPaths.length} locked file
                            {lockedPaths.length === 1 ? "" : "s"} stay out of this commit. The files
                            on disk do not change.
                          </p>
                          {onUnlockPaths ? (
                            <button
                              type="button"
                              className="shrink-0 text-micro font-medium text-[var(--color-accent)] hover:underline"
                              disabled={busy}
                              onClick={() => onUnlockPaths(lockedPaths)}
                            >
                              Unlock all
                            </button>
                          ) : null}
                        </div>
                      ) : null}

                      <button
                        type="button"
                        className="text-start text-micro text-[var(--color-text-subtle)] hover:text-[var(--color-text-muted)]"
                        onClick={() => setShowAdvanced((v) => !v)}
                      >
                        {showAdvanced ? "Less" : "More options"}
                      </button>

                      {showAdvanced ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1">
                            {CONVENTIONAL_TYPES.map((type) => (
                              <button
                                key={type}
                                type="button"
                                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-1.5 py-0.5 forge-mono text-micro text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                                disabled={busy}
                                onClick={() =>
                                  onCommitMessage(
                                    applyConventionalType(commitMessage, type),
                                  )
                                }
                              >
                                {type}
                              </button>
                            ))}
                          </div>
                          {canUndoLastCommit && onUndoLastCommit ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={onUndoLastCommit}
                            >
                              Undo last commit
                            </Button>
                          ) : null}
                          <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                            <input
                              type="checkbox"
                              checked={amend}
                              disabled={!canAmendSafely && !amend}
                              onChange={(e) => onAmend(e.target.checked)}
                            />
                            Amend last commit
                          </label>
                          {onCoAuthors ? (
                            <label className="block text-micro text-[var(--color-text-muted)]">
                              Co-authors
                              <textarea
                                className="gm-field mt-1 min-h-[3rem] w-full resize-y py-2 forge-mono text-micro"
                                placeholder={"Name <email@example.com>"}
                                value={coAuthors}
                                onChange={(e) => onCoAuthors(e.target.value)}
                              />
                            </label>
                          ) : null}
                          {(stagedCount > 0 || amend) && preview?.files.length ? (
                            <ul className="flex flex-wrap gap-1">
                              {preview.files.slice(0, 5).map((file) => (
                                <li
                                  key={file.path}
                                  className="max-w-[10rem] truncate rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 forge-mono text-micro text-[var(--color-text-subtle)]"
                                  title={file.path}
                                >
                                  {file.path.split(/[/\\]/).at(-1)}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            ),
          },
        ]}
      />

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

