import type { FileDiff } from "@gitmanager/shared-types";
import { LoadingState } from "@gitmanager/ui";

export interface DiffViewerProps {
  diff: FileDiff | undefined;
  isLoading: boolean;
  error: string | null;
  sideBySide?: boolean;
}

export function DiffViewer({ diff, isLoading, error, sideBySide }: DiffViewerProps) {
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
  if (diff.isBinary) {
    return (
      <div className="flex h-full min-h-[12rem] flex-col justify-center gap-1 px-4">
        <p className="text-sm text-[var(--color-text)]">Binary file</p>
        <p className="forge-mono text-xs text-[var(--color-text-muted)]">{diff.path}</p>
        <p className="text-xs text-[var(--color-text-subtle)]">No text diff is available.</p>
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
          {diff.lines.map((line, index) => (
            <DiffLine key={`${line.kind}-${index}`} line={line} />
          ))}
        </div>
      </div>
    </div>
  );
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
  if (line.kind === "hunk") {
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
      <span className="select-none px-1 text-right text-[var(--color-text-subtle)] tabular-nums">
        {line.oldLineNumber ?? ""}
      </span>
      <span className="select-none px-1 text-right text-[var(--color-text-subtle)] tabular-nums">
        {line.newLineNumber ?? ""}
      </span>
      <span className={`select-none text-center ${mark}`} aria-hidden>
        {marker}
      </span>
      <span className="whitespace-pre pr-3">{line.text}</span>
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
