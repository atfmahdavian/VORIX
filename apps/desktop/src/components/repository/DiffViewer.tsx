import { useMemo, type ReactNode } from "react";
import type { FileDiff, FilePreview } from "@gitmanager/shared-types";
import { Button, LoadingState } from "@gitmanager/ui";
import { extractHunkPatches } from "@/lib/diff-hunks";

export interface DiffViewerProps {
  diff: FileDiff | undefined;
  isLoading: boolean;
  error: string | null;
  sideBySide?: boolean;
  /** Worktree image/binary preview when text diff is unavailable. */
  filePreview?: FilePreview | null;
  filePreviewLoading?: boolean;
  /** Enable hunk stage/unstage controls for Changes mode. */
  stagingMode?: "staged" | "unstaged" | null;
  busy?: boolean;
  onStageHunk?: (patch: string) => void;
  onUnstageHunk?: (patch: string) => void;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

export function DiffViewer({
  diff,
  isLoading,
  error,
  sideBySide,
  filePreview,
  filePreviewLoading,
  stagingMode = null,
  busy,
  onStageHunk,
  onUnstageHunk,
}: DiffViewerProps) {
  const hunks = useMemo(
    () => (diff?.raw && stagingMode ? extractHunkPatches(diff.raw) : []),
    [diff?.raw, stagingMode],
  );

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[12rem] items-center justify-center">
        <LoadingState label="Loading diff…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex h-full min-h-[12rem] items-center px-4">
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      </div>
    );
  }
  if (!diff) {
    return (
      <div className="flex h-full min-h-[12rem] items-center justify-center px-4">
        <p className="text-sm text-[var(--color-text-muted)]">
          Select a file to preview its changes.
        </p>
      </div>
    );
  }
  if (diff.isBinary || IMAGE_EXT.test(diff.path)) {
    if (filePreviewLoading) {
      return (
        <div className="flex h-full min-h-[12rem] items-center justify-center">
          <LoadingState label="Loading preview…" />
        </div>
      );
    }
    if (filePreview?.isImage && filePreview.base64) {
      return (
        <div className="flex h-full min-h-0 flex-col">
          <DiffHeader diff={diff} />
          <div className="forge-scroll flex min-h-0 flex-1 items-start justify-center overflow-auto p-4">
            <img
              src={`data:${filePreview.mime};base64,${filePreview.base64}`}
              alt={diff.path}
              className="max-h-full max-w-full rounded-[var(--radius-md)] border border-[var(--color-border)] object-contain"
            />
          </div>
          <p className="shrink-0 px-3 py-2 text-[11px] text-[var(--color-text-subtle)]">
            Worktree preview · {(filePreview.size / 1024).toFixed(1)} KB
          </p>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-[12rem] flex-col justify-center gap-1 px-4">
        <p className="text-sm text-[var(--color-text)]">
          {IMAGE_EXT.test(diff.path) ? "Image file" : "Binary file"}
        </p>
        <p className="forge-mono text-xs text-[var(--color-text-muted)]">{diff.path}</p>
        <p className="text-xs text-[var(--color-text-subtle)]">
          {filePreview?.text ?? "No text diff is available."}
        </p>
      </div>
    );
  }

  if (sideBySide) {
    const deletions = diff.lines.filter((line) => line.kind === "delete");
    const additions = diff.lines.filter((line) => line.kind === "add");
    return (
      <div className="flex h-full min-h-0 flex-col">
        <DiffHeader diff={diff} />
        <p className="shrink-0 px-3 py-1.5 text-[11px] text-[var(--color-text-subtle)]">
          Adds and deletes in separate columns. Lines are not paired.
        </p>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-px overflow-hidden bg-[var(--color-border)]">
          <LineColumn title="Removed" lines={deletions} tone="delete" />
          <LineColumn title="Added" lines={additions} tone="add" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DiffHeader diff={diff} />
      <div className="forge-scroll min-h-0 flex-1 overflow-auto">
        <div className="min-w-full pb-3 forge-mono text-[12px] leading-5">
          {stagingMode && hunks.length > 0
            ? renderGroupedLines(diff, hunks, stagingMode, busy, onStageHunk, onUnstageHunk)
            : diff.lines.map((line, index) => (
                <DiffLine key={`${line.kind}-${index}`} line={line} />
              ))}
        </div>
      </div>
    </div>
  );
}

function renderGroupedLines(
  diff: FileDiff,
  hunks: { header: string; patch: string }[],
  stagingMode: "staged" | "unstaged",
  busy?: boolean,
  onStageHunk?: (patch: string) => void,
  onUnstageHunk?: (patch: string) => void,
) {
  const nodes: ReactNode[] = [];
  let hunkIndex = -1;
  for (let i = 0; i < diff.lines.length; i++) {
    const line = diff.lines[i];
    const isHunkHeader =
      line.kind === "hunk" ||
      line.kind === "meta" ||
      line.text.startsWith("@@");
    if (isHunkHeader && line.text.startsWith("@@")) {
      hunkIndex += 1;
      const hunk = hunks[hunkIndex];
      nodes.push(
        <div
          key={`hunk-bar-${hunkIndex}`}
          className="flex items-center justify-between gap-2 bg-[var(--color-bg-subtle)] px-3 py-0.5 text-[var(--color-diff-hunk)]"
        >
          <span className="min-w-0 truncate">{line.text}</span>
          {hunk ? (
            <span className="flex shrink-0 gap-1">
              {stagingMode === "unstaged" && onStageHunk ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onStageHunk(hunk.patch)}
                >
                  Stage hunk
                </Button>
              ) : null}
              {stagingMode === "staged" && onUnstageHunk ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onUnstageHunk(hunk.patch)}
                >
                  Unstage hunk
                </Button>
              ) : null}
            </span>
          ) : null}
        </div>,
      );
      continue;
    }
    nodes.push(<DiffLine key={`${line.kind}-${i}`} line={line} />);
  }
  return nodes;
}

function DiffHeader({ diff }: { diff: FileDiff }) {
  return (
    <div className="shrink-0 border-b border-[var(--color-border)] px-3 py-2">
      <p className="truncate text-[13px] text-[var(--color-text)]">{diff.path}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px]">
        {diff.oldPath && diff.oldPath !== diff.path ? (
          <span className="text-[var(--color-text-muted)]">renamed from {diff.oldPath}</span>
        ) : null}
        <span className="text-[var(--color-success)]">+{diff.additions} added</span>
        <span className="text-[var(--color-danger)]">−{diff.deletions} removed</span>
        {diff.isTruncated ? (
          <span className="text-[var(--color-warning)]">truncated</span>
        ) : null}
      </div>
    </div>
  );
}

function DiffLine({ line }: { line: FileDiff["lines"][number] }) {
  if (line.kind === "hunk" || (line.kind === "meta" && line.text.startsWith("@@"))) {
    return (
      <div className="bg-[var(--color-bg-subtle)] px-3 py-0.5 text-[var(--color-diff-hunk)]">
        {line.text}
      </div>
    );
  }

  const marker = line.kind === "add" ? "+" : line.kind === "delete" ? "−" : " ";
  const row =
    line.kind === "add"
      ? "bg-[var(--color-diff-add-bg)] text-[var(--color-text)]"
      : line.kind === "delete"
        ? "bg-[var(--color-diff-del-bg)] text-[var(--color-text)]"
        : "text-[var(--color-text-muted)]";
  const mark =
    line.kind === "add"
      ? "text-[var(--color-success)]"
      : line.kind === "delete"
        ? "text-[var(--color-danger)]"
        : "text-[var(--color-text-subtle)]";

  return (
    <div className={`grid grid-cols-[2.75rem_2.75rem_1.25rem_minmax(0,1fr)] ${row}`}>
      <span className="select-none px-1 text-end text-[var(--color-text-subtle)] tabular-nums">
        {line.oldLineNumber ?? ""}
      </span>
      <span className="select-none px-1 text-end text-[var(--color-text-subtle)] tabular-nums">
        {line.newLineNumber ?? ""}
      </span>
      <span className={`select-none text-center ${mark}`} aria-hidden>
        {marker}
      </span>
      <span className="whitespace-pre pe-3">{line.text}</span>
    </div>
  );
}

function LineColumn({
  title,
  lines,
  tone,
}: {
  title: string;
  lines: FileDiff["lines"];
  tone: "add" | "delete";
}) {
  return (
    <div className="flex min-h-0 flex-col bg-[var(--color-bg)]">
      <p className="shrink-0 border-b border-[var(--color-border)] px-2 py-1 text-[11px] text-[var(--color-text-muted)]">
        {title}
      </p>
      <div
        className={`forge-scroll min-h-0 flex-1 overflow-auto p-2 forge-mono text-[12px] leading-5 ${
          tone === "add" ? "bg-[var(--color-diff-add-bg)]" : "bg-[var(--color-diff-del-bg)]"
        }`}
      >
        {lines.length === 0 ? (
          <span className="text-[var(--color-text-subtle)]">None</span>
        ) : (
          lines.map((line, index) => (
            <div key={index} className="whitespace-pre">
              {line.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
