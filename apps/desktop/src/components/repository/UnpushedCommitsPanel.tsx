import { useMemo, useState } from "react";
import type { CommitSummary } from "@gitmanager/shared-types";
import { Button, Dialog, cn } from "@gitmanager/ui";
import { formatDualCalendarDate } from "@/lib/commit-date";

export interface UnpushedCommitsPanelProps {
  commits: CommitSummary[];
  loading?: boolean;
  busy?: boolean;
  branchName?: string | null;
  /** Optional — prefer toolbar Push; keep quiet here. */
  onPush?: () => void;
  onUndoLast?: () => void;
  onUndoCount?: (count: number) => void;
  onOpenCommit?: (hash: string) => void;
}

/** Compact list of local commits not on remote. Push lives in the toolbar. */
export function UnpushedCommitsPanel({
  commits,
  loading = false,
  busy = false,
  branchName,
  onPush,
  onUndoLast,
  onUndoCount,
  onOpenCommit,
}: UnpushedCommitsPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmCount, setConfirmCount] = useState<number | null>(null);

  const count = commits.length;
  const tip = commits[0] ?? null;

  const subtitle = useMemo(() => {
    if (loading && count === 0) return "Loading…";
    if (count === 0) return "Synced with remote";
    if (branchName) return `On ${branchName} · use Push in the toolbar`;
    return "Use Push in the toolbar";
  }, [loading, count, branchName]);

  if (!loading && count === 0) return null;

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-muted)]/40">
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <p className="text-[11px] font-medium text-[var(--color-text)]">
            {count > 0
              ? `${count} unpushed commit${count === 1 ? "" : "s"}`
              : "Unpushed commits"}
          </p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
            {subtitle}
          </p>
        </button>
        {onPush ? (
          <Button size="sm" disabled={busy || count === 0} onClick={onPush}>
            Push {count > 0 ? count : ""}
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || count === 0}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Hide" : "Details"}
        </Button>
      </div>

      {expanded && count > 0 ? (
        <div className="border-t border-[var(--color-border)]">
          {(onUndoLast || onUndoCount || onPush) && (
            <div className="flex flex-wrap gap-1 border-b border-[var(--color-border)]/70 px-2 py-1.5">
              {onPush ? (
                <Button size="sm" variant="ghost" disabled={busy} onClick={onPush}>
                  Push {count}
                </Button>
              ) : null}
              {onUndoLast ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={onUndoLast}
                  title="Soft-reset the tip commit. Changes stay staged."
                >
                  Undo tip
                </Button>
              ) : null}
              {onUndoCount && count > 1 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setConfirmAll(true)}
                  title="Soft-reset back to the remote tip. All unpushed changes stay staged."
                >
                  Undo all {count}
                </Button>
              ) : null}
            </div>
          )}

          <ul className="forge-scroll max-h-40 overflow-auto">
            {commits.map((commit, index) => {
              const dates = formatDualCalendarDate(commit.authoredAt);
              const isTip = index === 0;
              const fromTip = index + 1;
              return (
                <li
                  key={commit.hash}
                  className={cn(
                    "flex items-stretch gap-1 border-b border-[var(--color-border)]/60 last:border-b-0",
                    isTip && "bg-[var(--color-bg-subtle)]/50",
                  )}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 px-2.5 py-1.5 text-start hover:bg-[var(--color-bg-subtle)]/60"
                    onClick={() => onOpenCommit?.(commit.hash)}
                    title="Open in History"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[11px] text-[var(--color-text)]">
                        {commit.subject}
                      </span>
                      <span className="shrink-0 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                        {commit.shortHash}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-[var(--color-text-subtle)]">
                      {dates.gregorian}
                      {isTip ? " · tip" : ""}
                    </p>
                  </button>
                  {onUndoCount && !isTip ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="my-1 me-1 shrink-0"
                      disabled={busy}
                      title={`Undo tip through this commit (${fromTip})`}
                      onClick={() => setConfirmCount(fromTip)}
                    >
                      Undo {fromTip}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Dialog
        open={confirmAll}
        title={`Undo all ${count} unpushed commits?`}
        description="Soft reset to the remote tip. Your changes stay staged — nothing is deleted from disk."
        onClose={() => setConfirmAll(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmAll(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy || !onUndoCount}
              onClick={() => {
                setConfirmAll(false);
                onUndoCount?.(count);
              }}
            >
              Undo all {count}
            </Button>
          </>
        }
      />

      <Dialog
        open={confirmCount !== null}
        title={
          tip && confirmCount
            ? `Undo ${confirmCount} commit${confirmCount === 1 ? "" : "s"}?`
            : "Undo commits?"
        }
        description="Soft reset. Changes from those commits stay staged."
        onClose={() => setConfirmCount(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmCount(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy || confirmCount === null || !onUndoCount}
              onClick={() => {
                if (confirmCount != null) onUndoCount?.(confirmCount);
                setConfirmCount(null);
              }}
            >
              Undo {confirmCount ?? ""}
            </Button>
          </>
        }
      />
    </div>
  );
}
