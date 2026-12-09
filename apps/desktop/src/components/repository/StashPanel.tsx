import { useState } from "react";
import type { StashEntry } from "@gitmanager/shared-types";
import { Button, Dialog, Input, cn } from "@gitmanager/ui";
import { formatDualCalendarDate } from "@/lib/commit-date";

export interface StashPanelProps {
  stashes: StashEntry[];
  loading?: boolean;
  busy?: boolean;
  canStash: boolean;
  onStash: (message: string) => void;
  onApply: (stashRef: string) => void;
  onPop: (stashRef: string) => void;
  onDrop: (stashRef: string) => void;
}

export function StashPanel({
  stashes,
  loading = false,
  busy = false,
  canStash,
  onStash,
  onApply,
  onPop,
  onDrop,
}: StashPanelProps) {
  const [message, setMessage] = useState("");
  const [dropTarget, setDropTarget] = useState<StashEntry | null>(null);
  const [expanded, setExpanded] = useState(stashes.length > 0);
  const showDetails = expanded || stashes.length > 0 || message.length > 0;

  return (
    <div className="flex min-h-0 flex-col border-t border-[var(--color-border)]">
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 py-1.5">
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={showDetails}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Stash{stashes.length > 0 ? ` · ${stashes.length}` : ""}
          </p>
          <p className="truncate text-[10px] text-[var(--color-text-subtle)]">
            {loading
              ? "Loading…"
              : stashes.length === 0
                ? "One tap shelves your changes"
                : `${stashes.length} stashed`}
          </p>
        </button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !canStash}
          title={
            canStash
              ? "Save current changes onto the stash"
              : "Nothing to stash"
          }
          onClick={() => {
            onStash(message.trim());
            setMessage("");
            setExpanded(true);
          }}
        >
          Stash
        </Button>
      </div>

      {showDetails ? (
        <div className="shrink-0 px-2 pb-2">
          <Input
            placeholder="Optional stash message…"
            value={message}
            disabled={busy || !canStash}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && canStash && !busy) {
                event.preventDefault();
                onStash(message.trim());
                setMessage("");
              }
            }}
          />
        </div>
      ) : null}

      {showDetails && stashes.length > 0 ? (
        <ul className="forge-scroll max-h-44 min-h-0 overflow-auto border-t border-[var(--color-border)]">
          {stashes.map((stash) => {
            const dates = stash.createdAt
              ? formatDualCalendarDate(stash.createdAt)
              : null;
            return (
              <li
                key={stash.reflogSelector}
                className="border-b border-[var(--color-border)] px-2 py-2 last:border-b-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-[var(--color-text)]">
                      <span className="me-1 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                        {stash.reflogSelector}
                      </span>
                      {stash.message}
                    </p>
                    {dates ? (
                      <p
                        className="mt-0.5 truncate text-[10px] text-[var(--color-text-subtle)]"
                        title={dates.detail}
                      >
                        {dates.compact}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => onPop(stash.reflogSelector)}
                    title="Apply and remove from stash"
                  >
                    Pop
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => onApply(stash.reflogSelector)}
                    title="Apply but keep in stash"
                  >
                    Apply
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    className={cn("text-[var(--color-danger)]")}
                    onClick={() => setDropTarget(stash)}
                  >
                    Drop
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Dialog
        open={dropTarget !== null}
        onClose={() => setDropTarget(null)}
        title="Drop stash?"
        description={
          dropTarget
            ? `Remove ${dropTarget.reflogSelector} permanently. This cannot be undone.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDropTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!dropTarget) return;
                onDrop(dropTarget.reflogSelector);
                setDropTarget(null);
              }}
            >
              Drop stash
            </Button>
          </>
        }
      />
    </div>
  );
}
