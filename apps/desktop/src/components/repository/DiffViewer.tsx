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
        <p className="text-sm text-[var(--color-text-subtle)]">
          Select a file to preview changes.
        </p>
      </div>
    );
  }
  if (diff.isBinary) {
    return (
      <div className="flex h-full min-h-[12rem] items-center px-4">
        <p className="text-sm text-[var(--color-text-muted)]">
          Binary file — no text diff for{" "}
          <span className="forge-mono text-xs">{diff.path}</span>.
        </p>
      </div>
    );
  }

  const header = <DiffHeader diff={diff} />;

  if (sideBySide) {
    const deletions = diff.lines.filter((line) => line.kind === "delete");
    const additions = diff.lines.filter((line) => line.kind === "add");
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 px-3 py-2">{header}</div>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-px overflow-hidden bg-[var(--color-border)]">
          <LineColumn title="Removed" lines={deletions} tone="delete" />
          <LineColumn title="Added" lines={additions} tone="add" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 py-2">{header}</div>
      <pre className="forge-scroll min-h-0 flex-1 overflow-auto px-3 pb-3 forge-mono text-[11px] leading-relaxed">
        {diff.lines.map((line, index) => (
          <div
            key={`${line.kind}-${index}`}
            className={
              line.kind === "add"
                ? "bg-[var(--color-diff-add-bg)]"
                : line.kind === "delete"
                  ? "bg-[var(--color-diff-del-bg)]"
                  : line.kind === "hunk"
                    ? "text-[var(--color-diff-hunk)]"
                    : undefined
            }
          >
            <span className="mr-2 inline-block w-10 text-right text-[var(--color-text-subtle)]">
              {line.oldLineNumber ?? ""}
            </span>
            <span className="mr-2 inline-block w-10 text-right text-[var(--color-text-subtle)]">
              {line.newLineNumber ?? ""}
            </span>
            {line.text}
          </div>
        ))}
      </pre>
    </div>
  );
}

function DiffHeader({ diff }: { diff: FileDiff }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-subtle)]">
      <span className="forge-mono">{diff.path}</span>
      <span>
        +{diff.additions} −{diff.deletions}
        {diff.isTruncated ? (
          <span className="text-[var(--color-warning)]"> · diff truncated</span>
        ) : null}
      </span>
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
      <p className="shrink-0 border-b border-[var(--color-border)] px-2 py-1 text-xs text-[var(--color-text-muted)]">
        {title}
      </p>
      <pre
        className={`forge-scroll min-h-0 flex-1 overflow-auto p-2 forge-mono text-[11px] ${
          tone === "add"
            ? "bg-[var(--color-diff-add-bg)]"
            : "bg-[var(--color-diff-del-bg)]"
        }`}
      >
        {lines.length === 0 ? (
          <span className="text-[var(--color-text-subtle)]">—</span>
        ) : (
          lines.map((line, index) => <div key={index}>{line.text}</div>)
        )}
      </pre>
    </div>
  );
}