import { useMemo, useState } from "react";
import type { FileDiff } from "@gitmanager/shared-types";
import { Button, Dialog, LoadingState, Tabs, cn } from "@gitmanager/ui";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { FileChangeList } from "@/components/repository/FileChangeList";
import { ResizableColumns } from "@/components/shell/ResizableColumns";
import { generateCommitMessage } from "@/lib/generate-commit-message";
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
  const [generateHint, setGenerateHint] = useState<string | null>(null);

  const subjectLine = commitMessage.split("\n")[0] ?? "";
  const subjectLen = subjectLine.trimEnd().length;
  const changedCount =
    grouped.staged.length +
    grouped.unstaged.length +
    grouped.untracked.length +
    grouped.conflicted.length;

  const preview = useMemo(() => generateCommitMessage(grouped), [grouped]);

  const handleGenerate = () => {
    const generated = generateCommitMessage(grouped);
    if (!generated) {
      setGenerateHint("No changes to read. Stage or edit files first.");
      return;
    }
    onCommitMessage(generated.full);
    setGenerateHint(
      generated.source === "staged"
        ? `Generated from ${generated.files.length} staged file${generated.files.length === 1 ? "" : "s"}.`
        : `Nothing staged — generated from ${generated.files.length} working-tree change${generated.files.length === 1 ? "" : "s"}. Stage before committing.`,
    );
  };

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading changes…" />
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
            ),
          },
          {
            id: "diff",
            defaultSize: 480,
            flex: true,
            minSize: 240,
            children: (
              <>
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
              </>
            ),
          },
          {
            id: "commit",
            defaultSize: 300,
            minSize: 240,
            maxSize: 520,
            children: (
              <div className="relative flex h-full flex-col overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-28"
                  style={{ background: "var(--gradient-glow)" }}
                />
                <VorixMotionArt
                  variant="tide"
                  className="pointer-events-none absolute inset-x-2 top-8 h-14 opacity-40"
                  title="Tide — flow of working-tree changes"
                />

                <div className="relative flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-accent)]">
                      Compose
                    </p>
                    <h2 className="mt-0.5 text-sm font-semibold tracking-tight text-[var(--color-text)]">
                      Commit
                    </h2>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
                      Write a message, or generate one from the Changes column.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded-full bg-[var(--color-accent-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-accent)]">
                      {stagedCount} staged
                    </span>
                    <span className="text-[10px] text-[var(--color-text-subtle)]">
                      {changedCount} changed
                    </span>
                  </div>
                </div>

                <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-3">
                  {preview && preview.files.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {preview.files.slice(0, 4).map((file) => (
                        <span
                          key={file.path}
                          className="max-w-[9.5rem] truncate rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 forge-mono text-[9px] text-[var(--color-text-subtle)]"
                          title={file.path}
                        >
                          {file.action[0]}/{file.path.split(/[/\\]/).at(-1)}
                        </span>
                      ))}
                      {preview.files.length > 4 ? (
                        <span className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1.5 py-0.5 text-[9px] text-[var(--color-text-subtle)]">
                          +{preview.files.length - 4}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-2.5 py-2 text-[11px] text-[var(--color-text-subtle)]">
                      Stage files in Changes to preview what this commit will include.
                    </p>
                  )}

                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="vorix-commit-message"
                        className="text-[11px] font-medium text-[var(--color-text-muted)]"
                      >
                        Message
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
                      className="min-h-[8.5rem] flex-1 resize-none rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)]/90 p-3 text-sm leading-5 text-[var(--color-text)] shadow-[inset_0_1px_0_color-mix(in_srgb,var(--color-bg-elevated)_80%,transparent)] placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
                      value={commitMessage}
                      onChange={(e) => {
                        setGenerateHint(null);
                        onCommitMessage(e.target.value);
                      }}
                      placeholder={"feat: summarize the change\n\n- optional details"}
                      onKeyDown={(event) => {
                        if (
                          (event.metaKey || event.ctrlKey) &&
                          event.key === "Enter" &&
                          !commitDisabled
                        ) {
                          event.preventDefault();
                          onCommit();
                        }
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy || changedCount === 0}
                      onClick={handleGenerate}
                    >
                      Generate from changes
                    </Button>
                    {commitMessage.trim() ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                          setGenerateHint(null);
                          onCommitMessage("");
                        }}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                    <input
                      type="checkbox"
                      checked={amend}
                      onChange={(e) => onAmend(e.target.checked)}
                    />
                    Amend last commit
                  </label>

                  {commitHint ? (
                    <p className="text-xs text-[var(--color-danger)]">{commitHint}</p>
                  ) : generateHint ? (
                    <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                      {generateHint}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[var(--color-text-subtle)]">
                      Only staged files are committed · ⌘Enter to commit
                    </p>
                  )}

                  <Button
                    className="mt-auto"
                    onClick={onCommit}
                    disabled={commitDisabled}
                    loading={busy}
                  >
                    Commit{" "}
                    {stagedCount > 0
                      ? `${stagedCount} file${stagedCount === 1 ? "" : "s"}`
                      : ""}
                  </Button>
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
