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
    return <LoadingState label="Loading diff…" />;
  }
  if (error) {
    return (
      <p className="text-sm text-[var(--color-danger)]" role="alert">
        {error}
      </p>
    );
  }
  if (!diff) {
    return (
      <p className="text-sm text-[var(--color-text-subtle)]">
        Select a file to preview changes.
      </p>
    );
  }
  if (diff.isBinary) {
    return (
      <p className="text-sm text-[var(--color-text-muted)]">
        Binary file — diff preview is not available for <code>{diff.path}</code>.
      </p>
    );
  }

  const header = <DiffHeader diff={diff} />;

  if (sideBySide) {
    const deletions = diff.lines.filter((line) => line.kind === "delete");
    const additions = diff.lines.filter((line) => line.kind === "add");
    return (
      <div className="flex flex-col gap-3">
        {header}
        <div className="grid gap-3 md:grid-cols-2">
          <LineColumn title="Removed" lines={deletions} tone="delete" />
          <LineColumn title="Added" lines={additions} tone="add" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {header}
      <pre className="max-h-[32rem] overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 font-mono text-[11px] leading-relaxed">
        {diff.lines.map((line, index) => (
          <div
            key={`${line.kind}-${index}`}
            className={
              line.kind === "add"
                ? "bg-[var(--color-success-muted)]/40"
                : line.kind === "delete"
                  ? "bg-[var(--color-danger-muted)]/50"
                  : line.kind === "hunk"
                    ? "text-[var(--color-accent)]"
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
      <span className="font-mono">{diff.path}</span>
      <span>
        +{diff.additions} −{diff.deletions}
        {diff.isTruncated ? " · truncated" : ""}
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
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)]">
      <p className="border-b border-[var(--color-border)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
        {title}
      </p>
      <pre
        className={`max-h-80 overflow-auto p-3 font-mono text-[11px] ${
          tone === "add"
            ? "bg-[var(--color-success-muted)]/30"
            : "bg-[var(--color-danger-muted)]/40"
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