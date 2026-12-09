import { useMemo, useState } from "react";
import type { CommitSummary } from "@gitmanager/shared-types";
import { Button, Dialog, cn } from "@gitmanager/ui";
import { formatDualCalendarDate } from "@/lib/commit-date";

export interface UnpushedCommitsPanelProps {
  commits: CommitSummary[];
  loading?: boolean;
  busy?: boolean;
  branchName?: string | null;
  onPush: () => void;
  onUndoLast: () => void;
  onUndoCount: (count: number) => void;
  onOpenCommit?: (hash: string) => void;
}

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
  const [expanded, setExpanded] = useState(true);
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmCount, setConfirmCount] = useState<number | null>(null);

  const count = commits.length;
  const tip = commits[0] ?? null;

  const subtitle = useMemo(() => {
    if (loading && count === 0) return "Loading…";
    if (count === 0) return "Synced with remote";
    if (branchName) return `On ${branchName} · not on remote yet`;
    return "Not on remote yet";
  }, [loading, count, branchName]);

  if (!loading && count === 0) return null;

  return (
    <div className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]">
      <div className="flex items-start gap-2 px-2.5 py-2">
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <p className="text-[11px] font-semibold text-[var(--color-accent)]">
            {count > 0
              ? `${count} unpushed commit${count === 1 ? "" : "s"}`
              : "Unpushed commits"}
          </p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--color-text-muted)]">
            {subtitle}
          </p>
        </button>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          <Button size="sm" disabled={busy || count === 0} onClick={onPush}>
            Push {count > 0 ? count : ""}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy || count === 0}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Hide" : "Manage"}
          </Button>
        </div>
      </div>

      {expanded && count > 0 ? (
        <div className="border-t border-[color-mix(in_srgb,var(--color-accent)_25%,var(--color-border))]">
          <div className="flex flex-wrap gap-1 border-b border-[var(--color-border)]/70 px-2 py-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onUndoLast}
              title="Soft-reset the tip commit. Changes stay staged."
            >
              Undo tip
            </Button>
            {count > 1 ? (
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

          <ul className="forge-scroll max-h-52 overflow-auto">
            {commits.map((commit, index) => {
              const dates = formatDualCalendarDate(commit.authoredAt);
              const isTip = index === 0;
              const fromTip = index + 1;
              return (
                <li
                  key={commit.hash}
                  className={cn(
                    "flex items-stretch gap-1 border-b border-[var(--color-border)]/60 last:border-b-0",
                    isTip && "bg-[color-mix(in_srgb,var(--color-accent)_6%,transparent)]",
                  )}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 px-2.5 py-1.5 text-start hover:bg-[var(--color-bg-subtle)]/60"
                    onClick={() => onOpenCommit?.(commit.hash)}
                    title="Open in History"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="min-w-0 truncate text-[12px] font-medium text-[var(--color-text)]">
                        {commit.subject}
                      </p>
                      <span className="shrink-0 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                        {commit.shortHash}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[var(--color-text-muted)]">
                      {isTip ? "Tip · " : ""}
                      {commit.authorName}
                      <span className="mx-1 opacity-50">·</span>
                      {dates.gregorian}
                    </p>
                  </button>
                  {fromTip > 1 ? (
                    <div className="flex shrink-0 items-center pe-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        title={`Soft-reset the newest ${fromTip} commits`}
                        onClick={() => setConfirmCount(fromTip)}
                      >
                        Undo {fromTip}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {tip ? (
            <p className="px-2.5 py-1.5 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
              Undo is always soft — file changes stay staged. Pushed history is never rewritten.
            </p>
          ) : null}
        </div>
      ) : null}

      <Dialog
        open={confirmAll}
        title={`Undo all ${count} unpushed commits?`}
        description="Moves the branch tip back to the remote. Every change from those commits stays staged so you can recommit."
        onClose={() => setConfirmAll(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmAll(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmAll(false);
                onUndoCount(count);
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
          confirmCount
            ? `Undo the newest ${confirmCount} commit${confirmCount === 1 ? "" : "s"}?`
            : "Undo commits?"
        }
        description="Soft reset only. Changes stay staged. Commits already on the remote are not touched."
        onClose={() => setConfirmCount(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmCount(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirmCount) onUndoCount(confirmCount);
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
