import { useMemo, useState } from "react";
import type { Repository } from "@gitmanager/shared-types";
import { Button, cn } from "@gitmanager/ui";
import { useLibrarySyncStatuses } from "@/hooks/queries";
import { runBulkRemoteAction, summarizeBulkResults } from "@/lib/bulk-remote";
import { useFeedbackStore } from "@/stores/feedback-store";

export interface WorkspacePulseProps {
  repositories: Repository[];
  onOpenRepository: (repositoryId: string) => void;
  /** Attention strip only — no bulk sync command center. */
  compact?: boolean;
}

export function WorkspacePulse({
  repositories,
  onOpenRepository,
  compact = false,
}: WorkspacePulseProps) {
  const showFeedback = useFeedbackStore((s) => s.show);
  const [busy, setBusy] = useState<"fetch" | "pull" | "push" | null>(null);
  const [showBulk, setShowBulk] = useState(false);
  const repoIds = useMemo(() => repositories.map((r) => r.id), [repositories]);
  const { byId, behindCount, conflictCount, queries } =
    useLibrarySyncStatuses(repoIds);

  const aheadCount = Object.values(byId).filter((s) => s.ahead > 0).length;
  const dirtyCount = Object.values(byId).filter((s) => s.dirty).length;
  const loaded = Object.keys(byId).length;
  const health =
    repositories.length === 0
      ? 100
      : Math.round(
          100 -
            (behindCount / Math.max(1, repositories.length)) * 35 -
            (conflictCount / Math.max(1, repositories.length)) * 45 -
            (aheadCount / Math.max(1, repositories.length)) * 10 -
            (dirtyCount / Math.max(1, repositories.length)) * 8,
        );
  const clampedHealth = Math.max(0, Math.min(100, health));
  const tone =
    conflictCount > 0 || clampedHealth < 50
      ? "blocked"
      : behindCount > 0 || clampedHealth < 75
        ? "caution"
        : "ready";

  const attention = repositories
    .map((repo) => {
      const sync = byId[repo.id];
      if (!sync) return null;
      if (sync.conflicted <= 0 && sync.behind <= 0 && sync.ahead <= 0 && !sync.dirty) {
        return null;
      }
      return { repo, sync };
    })
    .filter(Boolean)
    .slice(0, 8) as {
    repo: Repository;
    sync: (typeof byId)[string];
  }[];

  const runBulk = async (action: "fetch" | "pull" | "push") => {
    if (busy || repositories.length === 0) return;
    setBusy(action);
    try {
      const results = await runBulkRemoteAction(
        action,
        repositories.map((r) => ({ id: r.id, name: r.name })),
      );
      const summary = summarizeBulkResults(action, results);
      showFeedback(summary.tone, summary.title, summary.detail);
      await Promise.all(queries.map((q) => q.refetch()));
    } catch (err) {
      showFeedback(
        "error",
        "Workspace sync failed",
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(null);
    }
  };

  if (compact) {
    if (attention.length === 0) {
      return null;
    }

    return (
      <section
        data-tour="tour-workspace-pulse"
        className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Needs attention
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--color-text-muted)]">
              {conflictCount > 0
                ? `${conflictCount} with conflicts`
                : behindCount > 0
                  ? `${behindCount} behind remote`
                  : aheadCount > 0
                    ? `${aheadCount} with unpushed commits`
                    : dirtyCount > 0
                      ? `${dirtyCount} with local changes`
                      : "Scanning…"}
            </p>
          </div>
          <button
            type="button"
            className="text-[11px] text-[var(--color-accent)] hover:underline"
            onClick={() => setShowBulk((v) => !v)}
          >
            {showBulk ? "Hide sync" : "Bulk sync"}
          </button>
        </div>

        {showBulk ? (
          <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] px-4 py-2.5">
            <Button
              size="sm"
              variant="ghost"
              disabled={Boolean(busy) || repositories.length === 0}
              loading={busy === "fetch"}
              onClick={() => void runBulk("fetch")}
            >
              Fetch all
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={Boolean(busy) || behindCount === 0}
              loading={busy === "pull"}
              onClick={() => void runBulk("pull")}
            >
              Pull behind
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={Boolean(busy) || aheadCount === 0}
              loading={busy === "push"}
              onClick={() => void runBulk("push")}
            >
              Push ahead
            </Button>
          </div>
        ) : null}

        {attention.length > 0 ? (
          <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
            {attention.slice(0, 5).map(({ repo, sync }) => (
              <li key={repo.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-4 py-2 text-start hover:bg-[var(--color-bg-subtle)]"
                  onClick={() => onOpenRepository(repo.id)}
                >
                  <span className="min-w-0 truncate text-sm text-[var(--color-text)]">
                    {repo.name}
                  </span>
                  <span className="shrink-0 forge-mono text-[11px] text-[var(--color-text-muted)]">
                    {sync.conflicted > 0
                      ? `${sync.conflicted} conflict`
                      : sync.behind > 0
                        ? `${sync.behind}↓`
                        : sync.ahead > 0
                          ? `${sync.ahead}↑`
                          : sync.dirty
                            ? "dirty"
                            : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    );
  }

  return (
    <section
      data-tour="tour-workspace-pulse"
      className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Workspace Pulse
          </p>
          <p className="mt-1 text-sm text-[var(--color-text)]">
            Multi-repo health at a glance.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-end">
            <p
              className={cn(
                "text-2xl font-semibold tabular-nums",
                tone === "ready" && "text-[var(--color-success)]",
                tone === "caution" && "text-[var(--color-warning)]",
                tone === "blocked" && "text-[var(--color-danger)]",
              )}
            >
              {loaded === 0 ? "—" : clampedHealth}
            </p>
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-subtle)]">
              pulse
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 px-4 py-3 sm:grid-cols-4">
        <PulseStat label="Behind" value={behindCount} warn={behindCount > 0} />
        <PulseStat label="Ahead" value={aheadCount} warn={aheadCount > 0} />
        <PulseStat label="Dirty" value={dirtyCount} />
        <PulseStat
          label="Conflicts"
          value={conflictCount}
          warn={conflictCount > 0}
          danger={conflictCount > 0}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] px-4 py-3">
        <Button
          size="sm"
          variant="secondary"
          disabled={Boolean(busy) || repositories.length === 0}
          loading={busy === "fetch"}
          onClick={() => void runBulk("fetch")}
        >
          Fetch all
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={Boolean(busy) || behindCount === 0}
          loading={busy === "pull"}
          onClick={() => void runBulk("pull")}
        >
          Pull behind ({behindCount})
        </Button>
        <Button
          size="sm"
          disabled={Boolean(busy) || aheadCount === 0}
          loading={busy === "push"}
          onClick={() => void runBulk("push")}
        >
          Push ahead ({aheadCount})
        </Button>
      </div>

      {attention.length > 0 ? (
        <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
          {attention.map(({ repo, sync }) => (
            <li key={repo.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 px-4 py-2 text-start hover:bg-[var(--color-bg-subtle)]"
                onClick={() => onOpenRepository(repo.id)}
              >
                <span className="min-w-0 truncate text-sm text-[var(--color-text)]">
                  {repo.name}
                </span>
                <span className="shrink-0 forge-mono text-[11px] text-[var(--color-text-muted)]">
                  {sync.conflicted > 0
                    ? `${sync.conflicted} conflict`
                    : sync.behind > 0
                      ? `${sync.behind}↓`
                      : sync.ahead > 0
                        ? `${sync.ahead}↑`
                        : sync.dirty
                          ? "dirty"
                          : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-[var(--color-border)] px-4 py-3 text-[12px] text-[var(--color-text-muted)]">
          All scanned repositories look calm.
        </p>
      )}
    </section>
  );
}

function PulseStat({
  label,
  value,
  warn,
  danger,
}: {
  label: string;
  value: number;
  warn?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-subtle)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 text-lg font-semibold tabular-nums",
          danger
            ? "text-[var(--color-danger)]"
            : warn
              ? "text-[var(--color-warning)]"
              : "text-[var(--color-text)]",
        )}
      >
        {value}
      </p>
    </div>
  );
}
