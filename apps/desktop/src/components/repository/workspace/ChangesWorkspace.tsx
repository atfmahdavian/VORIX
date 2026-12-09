import { useMemo, useState, type ReactNode } from "react";
import type {
  BlameSummary,
  CommitSummary,
  FileDiff,
  FilePreview,
  StashEntry,
} from "@gitmanager/shared-types";
import { Button, Dialog, LoadingState, Tabs, cn } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { FileChangeList } from "@/components/repository/FileChangeList";
import { StashPanel } from "@/components/repository/StashPanel";
import { UnpushedCommitsPanel } from "@/components/repository/UnpushedCommitsPanel";
import { ResizableColumns } from "@/components/shell/ResizableColumns";
import { generateCommitMessage } from "@/lib/generate-commit-message";
import {
  applyConventionalType,
  CONVENTIONAL_TYPES,
  isProtectedBranch,
} from "@/lib/protect-branch";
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
  /** Optional Co-authored-by lines appended to the commit message. */
  coAuthors?: string;
  onCoAuthors?: (value: string) => void;
  canAmendSafely?: boolean;
  filePreview?: FilePreview | null;
  filePreviewLoading?: boolean;
  busy: boolean;
  stashes?: StashEntry[];
  stashesLoading?: boolean;
  onStash?: (message: string) => void;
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
}: ChangesWorkspaceProps) {
  const onProtectedBranch = isProtectedBranch(branchName);
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  const [discardPaths, setDiscardPaths] = useState<string[] | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const subjectLine = commitMessage.split("\n")[0] ?? "";
  const subjectLen = subjectLine.trimEnd().length;
  const unstagedCount = grouped.unstaged.length + grouped.untracked.length;
  const conflictCount = grouped.conflicted.length;
  const changedCount = stagedCount + unstagedCount + conflictCount;
  const hasMessage = commitMessage.trim().length > 0;
  const canCommitStaged =
    !busy && !messageInvalid && hasMessage && (stagedCount > 0 || amend) && conflictCount === 0;
  const canCommitAll =
    !busy &&
    !messageInvalid &&
    hasMessage &&
    !amend &&
    conflictCount === 0 &&
    stagedCount === 0 &&
    unstagedCount > 0 &&
    Boolean(onStageAllAndCommit);

  const preview = useMemo(() => generateCommitMessage(grouped), [grouped]);

  const handleSuggestMessage = () => {
    const generated = generateCommitMessage(grouped);
    if (!generated) return;
    onCommitMessage(generated.full);
  };

  const step: 1 | 2 | 3 =
    conflictCount > 0
      ? 1
      : changedCount === 0
        ? 1
        : stagedCount === 0 && !amend
          ? 1
          : !hasMessage
            ? 2
            : 3;

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading changes…" />
      </section>
    );
  }

  const commitTarget =
    branchName && branchName.trim()
      ? `Commit to ${branchName}`
      : "Commit";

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
                    busy={busy}
                  />
                </div>
                {onStash && onStashApply && onStashPop && onStashDrop ? (
                  <StashPanel
                    stashes={stashes}
                    loading={stashesLoading}
                    busy={busy}
                    canStash={changedCount > 0 && conflictCount === 0}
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
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-2 py-1.5">
                  <Tabs
                    items={[
                      {
                        id: "unstaged",
                        label: unstagedCount
                          ? `Working tree (${unstagedCount})`
                          : "Working tree",
                      },
                      {
                        id: "staged",
                        label: stagedCount ? `In commit (${stagedCount})` : "In commit",
                      },
                    ]}
                    value={diffKind}
                    onChange={(id) => onDiffKindChange(id as "staged" | "unstaged")}
                  />
                  <Button
                    size="sm"
                    variant={sideBySide ? "secondary" : "ghost"}
                    onClick={() => onSideBySideChange(!sideBySide)}
                  >
                    Split view
                  </Button>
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
                  />
                  {todoHits.length > 0 ? (
                    <div className="shrink-0 border-t border-[var(--color-border)] px-3 py-2">
                      <p className="text-[11px] font-semibold text-[var(--color-warning)]">
                        {todoHits.length} marker
                        {todoHits.length === 1 ? "" : "s"} in this diff
                      </p>
                      <ul className="mt-1 space-y-0.5">
                        {todoHits.slice(0, 6).map((hit, index) => (
                          <li
                            key={`${hit.kind}-${index}`}
                            className="truncate forge-mono text-[11px] text-[var(--color-text-muted)]"
                          >
                            <span className="text-[var(--color-warning)]">{hit.kind}</span>{" "}
                            {hit.text || hit.line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {selectedPath ? (
                    <div className="shrink-0 border-t border-[var(--color-border)] px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-medium text-[var(--color-text-muted)]">
                          Blame summary
                        </p>
                        {onLoadBlame ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy || blameLoading}
                            loading={blameLoading}
                            onClick={onLoadBlame}
                          >
                            Who owns this?
                          </Button>
                        ) : null}
                      </div>
                      {blame ? (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[var(--color-text-muted)]">
                          {blame.authors.map((author) => (
                            <li key={`${author.email}-${author.name}`}>
                              {author.name} · {author.lines}/
                              {blame.totalLines} lines
                            </li>
                          ))}
                        </ul>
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
                <header className="shrink-0 border-b border-[var(--color-border)] px-3 py-3">
                  <h2 className="text-sm font-semibold tracking-tight text-[var(--color-text)]">
                    Commit
                  </h2>
                  <ol className="mt-2.5 flex items-center gap-1.5" aria-label="Commit steps">
                    <StepChip n={1} label="Files" active={step === 1} done={step > 1} />
                    <span className="text-[var(--color-text-subtle)]" aria-hidden>
                      →
                    </span>
                    <StepChip n={2} label="Message" active={step === 2} done={step > 2} />
                    <span className="text-[var(--color-text-subtle)]" aria-hidden>
                      →
                    </span>
                    <StepChip n={3} label="Commit" active={step === 3} done={false} />
                  </ol>
                </header>

                <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-3">
                  {needsPublish && onPublish ? (
                    <div className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)] px-2.5 py-2">
                      <div className="min-w-0 text-[11px] leading-relaxed">
                        <p className="font-semibold text-[var(--color-accent)]">
                          Branch not on remote
                        </p>
                        <p className="mt-0.5 text-[var(--color-text-muted)]">
                          Publish to share your commits.
                        </p>
                      </div>
                      <Button size="sm" disabled={busy} onClick={onPublish}>
                        Publish
                      </Button>
                    </div>
                  ) : onPush &&
                    onUndoUnpushedCount &&
                    (aheadCount > 0 || unpushedCommits.length > 0) ? (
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

                  {sinceYouLeftLoading || sinceYouLeft.length > 0 ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-2">
                      <p className="text-[11px] font-semibold text-[var(--color-text)]">
                        Since you left
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--color-text-muted)]">
                        Commits on this branch since last open
                      </p>
                      {sinceYouLeftLoading ? (
                        <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
                          Loading…
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {sinceYouLeft.slice(0, 6).map((commit) => (
                            <li key={commit.hash}>
                              <button
                                type="button"
                                className="flex w-full items-center justify-between gap-2 text-start text-[11px] hover:text-[var(--color-accent)]"
                                onClick={() => onOpenSinceCommit?.(commit.hash)}
                              >
                                <span className="min-w-0 truncate text-[var(--color-text)]">
                                  {commit.subject}
                                </span>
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

                  {conflictCount > 0 ? (
                    <GuidanceCard tone="danger">
                      <p className="font-medium">Resolve conflicts first</p>
                      <p className="mt-1 text-[var(--color-text-muted)]">
                        Edit conflicted files, then use Stage resolved on each one before
                        committing.
                      </p>
                    </GuidanceCard>
                  ) : changedCount === 0 ? (
                    <GuidanceCard>
                      <p className="font-medium">Nothing to commit</p>
                      <p className="mt-1 text-[var(--color-text-muted)]">
                        Your working tree is clean. Edit files, then come back here.
                      </p>
                    </GuidanceCard>
                  ) : stagedCount === 0 && !amend ? (
                    <GuidanceCard tone={hasMessage ? "success" : "accent"}>
                      <p className="font-medium">
                        {hasMessage
                          ? "Ready — commit everything below"
                          : "Step 1 — pick what goes in this commit"}
                      </p>
                      <p className="mt-1 text-[var(--color-text-muted)]">
                        {hasMessage
                          ? `${unstagedCount} file${unstagedCount === 1 ? "" : "s"} will be included, then committed.`
                          : `${unstagedCount} changed file${unstagedCount === 1 ? "" : "s"} waiting. Include them all, or Include individual files in the list.`}
                      </p>
                      {!hasMessage ? (
                        <Button
                          className="mt-2.5"
                          size="sm"
                          disabled={busy}
                          onClick={onStageAll}
                        >
                          Include all {unstagedCount} file
                          {unstagedCount === 1 ? "" : "s"}
                        </Button>
                      ) : null}
                    </GuidanceCard>
                  ) : (
                    <GuidanceCard tone="success">
                      <p className="font-medium">
                        {amend
                          ? "Amending last commit"
                          : `${stagedCount} file${stagedCount === 1 ? "" : "s"} ready`}
                      </p>
                      <p className="mt-1 text-[var(--color-text-muted)]">
                        {amend
                          ? "Rewrite the tip commit with a new message (and any staged files)."
                          : unstagedCount > 0
                            ? `${unstagedCount} more file${unstagedCount === 1 ? "" : "s"} left out of this commit.`
                            : "Write a short message, then commit."}
                      </p>
                    </GuidanceCard>
                  )}

                  {(stagedCount > 0 || amend) && preview?.files.length ? (
                    <ul className="flex flex-wrap gap-1">
                      {preview.files.slice(0, 5).map((file) => (
                        <li
                          key={file.path}
                          className="max-w-[10rem] truncate rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 forge-mono text-[9px] text-[var(--color-text-subtle)]"
                          title={file.path}
                        >
                          {file.path.split(/[/\\]/).at(-1)}
                        </li>
                      ))}
                      {preview.files.length > 5 ? (
                        <li className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 text-[9px] text-[var(--color-text-subtle)]">
                          +{preview.files.length - 5}
                        </li>
                      ) : null}
                    </ul>
                  ) : null}

                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="vorix-commit-message"
                        className="text-[11px] font-medium text-[var(--color-text-muted)]"
                      >
                        Step 2 — message
                      </label>
                      <span
                        className={cn(
                          "forge-mono text-[10px]",
                          subjectLen > 72
                            ? "text-[var(--color-warning)]"
                            : "text-[var(--color-text-subtle)]",
                        )}
                      >
                        {subjectLen}/72
                      </span>
                    </div>
                    <textarea
                      id="vorix-commit-message"
                      className="min-h-[7.5rem] flex-1 resize-none rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm leading-5 text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
                      value={commitMessage}
                      onChange={(e) => onCommitMessage(e.target.value)}
                      placeholder="What did you change, and why?"
                      disabled={changedCount === 0 && !amend}
                      onKeyDown={(event) => {
                        if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") {
                          return;
                        }
                        event.preventDefault();
                        if (canCommitStaged) onCommit();
                        else if (canCommitAll && onStageAllAndCommit) onStageAllAndCommit();
                      }}
                    />
                    <div className="mt-2 flex flex-wrap gap-1">
                      {CONVENTIONAL_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-1.5 py-0.5 forge-mono text-[10px] text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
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
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy || changedCount === 0}
                        onClick={handleSuggestMessage}
                      >
                        Suggest message
                      </Button>
                      {commitMessage.trim() ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => onCommitMessage("")}
                        >
                          Clear
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {onProtectedBranch ? (
                    <p className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] px-2 py-1.5 text-[11px] text-[var(--color-warning)]">
                      You are committing directly on{" "}
                      <span className="font-semibold">{branchName}</span>. Prefer a
                      feature branch unless this is intentional.
                    </p>
                  ) : null}

                  {commitHint && messageInvalid ? (
                    <p className="text-xs text-[var(--color-danger)]">{commitHint}</p>
                  ) : null}

                  <div className="mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                    {canCommitAll ? (
                      <Button
                        disabled={!canCommitAll}
                        loading={busy}
                        onClick={onStageAllAndCommit}
                      >
                        Stage all & commit
                        {unstagedCount > 0 ? ` (${unstagedCount})` : ""}
                      </Button>
                    ) : (
                      <Button
                        disabled={!canCommitStaged}
                        loading={busy}
                        onClick={onCommit}
                        title={
                          conflictCount > 0
                            ? "Resolve conflicts first"
                            : stagedCount === 0 && !amend
                              ? "Include files first, or use Stage all & commit"
                              : !hasMessage
                                ? "Write a commit message"
                                : undefined
                        }
                      >
                        {amend
                          ? "Amend commit"
                          : stagedCount > 0
                            ? `${commitTarget} · ${stagedCount}`
                            : commitTarget}
                      </Button>
                    )}

                    {!canCommitStaged && !canCommitAll && changedCount > 0 && conflictCount === 0 ? (
                      <p className="text-center text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
                        {!hasMessage
                          ? "Add a message above to enable commit."
                          : stagedCount === 0
                            ? "Include files (left), or use Stage all & commit after writing a message."
                            : null}
                      </p>
                    ) : (
                      <p className="text-center text-[11px] text-[var(--color-text-subtle)]">
                        ⌘Enter to commit
                      </p>
                    )}

                    {canUndoLastCommit && onUndoLastCommit ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={onUndoLastCommit}
                        title="Soft-reset the tip commit if it has not been pushed. Changes stay staged."
                      >
                        Undo last commit
                      </Button>
                    ) : null}

                    <button
                      type="button"
                      className="text-start text-[11px] text-[var(--color-text-subtle)] underline-offset-2 hover:text-[var(--color-text-muted)] hover:underline"
                      onClick={() => setShowAdvanced((v) => !v)}
                    >
                      {showAdvanced ? "Hide advanced" : "Advanced"}
                    </button>
                    {showAdvanced ? (
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                          <input
                            type="checkbox"
                            checked={amend}
                            disabled={!canAmendSafely && !amend}
                            onChange={(e) => onAmend(e.target.checked)}
                          />
                          Amend last commit (rewrite tip)
                        </label>
                        {!canAmendSafely ? (
                          <p className="text-[10px] text-[var(--color-warning)]">
                            Tip is already on the remote — amend is blocked.
                          </p>
                        ) : null}
                        {onCoAuthors ? (
                          <label className="block text-[11px] text-[var(--color-text-muted)]">
                            Co-authors
                            <textarea
                              className="mt-1 min-h-[3.5rem] w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-2 forge-mono text-[11px] text-[var(--color-text)]"
                              placeholder={"Name <email@example.com>"}
                              value={coAuthors}
                              onChange={(e) => onCoAuthors(e.target.value)}
                            />
                            <span className="mt-0.5 block text-[10px] text-[var(--color-text-subtle)]">
                              One per line — appended as Co-authored-by trailers
                            </span>
                          </label>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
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

function StepChip({
  n,
  label,
  active,
  done,
}: {
  n: number;
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
        active &&
          "bg-[var(--color-accent-muted)] text-[var(--color-accent)]",
        done && !active && "text-[var(--color-success)]",
        !active && !done && "text-[var(--color-text-subtle)]",
      )}
    >
      <span
        className={cn(
          "inline-flex size-3.5 items-center justify-center rounded-full text-[9px]",
          active && "bg-[var(--color-accent)] text-[var(--color-bg)]",
          done && !active && "bg-[var(--color-success)] text-[var(--color-bg)]",
          !active && !done && "bg-[var(--color-bg-muted)]",
        )}
      >
        {done && !active ? "✓" : n}
      </span>
      {label}
    </li>
  );
}

function GuidanceCard({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "success" | "danger";
}) {
  const toneClass =
    tone === "accent"
      ? "border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]"
      : tone === "success"
        ? "border-[color-mix(in_srgb,var(--color-success)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]"
        : tone === "danger"
          ? "border-[color-mix(in_srgb,var(--color-danger)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]"
          : "border-[var(--color-border)] bg-[var(--color-bg-muted)]/60";
  return (
    <div className={cn("rounded-[var(--radius-md)] border px-2.5 py-2 text-[11px] leading-relaxed", toneClass)}>
      {children}
    </div>
  );
}
