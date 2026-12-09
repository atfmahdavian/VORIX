import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PullStrategy, Repository } from "@gitmanager/shared-types";
import { Button, Dialog, cn } from "@gitmanager/ui";
import { useLibrarySyncStatuses, useSettingsQuery } from "@/hooks/queries";
import {
  runBulkRemoteAction,
  summarizeBulkResults,
  type BulkRemoteResult,
} from "@/lib/bulk-remote";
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
  const { t } = useTranslation();
  const showFeedback = useFeedbackStore((s) => s.show);
  const settingsQuery = useSettingsQuery();
  const pullStrategy = (settingsQuery.data?.pullStrategy ?? "ff-only") as PullStrategy;
  const [busy, setBusy] = useState<"fetch" | "pull" | "push" | null>(null);
  const [showBulk, setShowBulk] = useState(false);
  const [stashPrompt, setStashPrompt] = useState<BulkRemoteResult[] | null>(null);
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

  const targetsFor = (action: "fetch" | "pull" | "push") => {
    if (action === "fetch") {
      return repositories.map((r) => ({ id: r.id, name: r.name }));
    }
    if (action === "pull") {
      return repositories
        .filter((r) => (byId[r.id]?.behind ?? 0) > 0)
        .map((r) => ({ id: r.id, name: r.name }));
    }
    return repositories
      .filter((r) => (byId[r.id]?.ahead ?? 0) > 0)
      .map((r) => ({ id: r.id, name: r.name }));
  };

  const runBulk = async (
    action: "fetch" | "pull" | "push",
    options?: { stashAndPull?: boolean; targets?: { id: string; name: string }[] },
  ) => {
    if (busy) return;
    const targets = options?.targets ?? targetsFor(action);
    if (targets.length === 0) {
      showFeedback(
        "info",
        action === "pull"
          ? t("pulse.nothingBehind")
          : action === "push"
            ? t("pulse.nothingAhead")
            : t("library.nothingToRun"),
      );
      return;
    }
    setBusy(action);
    try {
      const results = await runBulkRemoteAction(
        action,
        targets,
        undefined,
        {
          stashAndPull: options?.stashAndPull,
          pullStrategy,
        },
      );
      const needsStash = results.filter((result) => result.needsStash);
      if (action === "pull" && !options?.stashAndPull && needsStash.length > 0) {
        setStashPrompt(needsStash);
      }
      const summary = summarizeBulkResults(action, results);
      showFeedback(summary.tone, summary.title, summary.detail);
      await Promise.all(queries.map((q) => q.refetch()));
    } catch (err) {
      showFeedback(
        "error",
        t("pulse.syncFailed"),
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setBusy(null);
    }
  };

  const syncButtons = (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant={compact ? "ghost" : "secondary"}
        disabled={Boolean(busy) || repositories.length === 0}
        loading={busy === "fetch"}
        onClick={() => void runBulk("fetch")}
      >
        {t("pulse.fetchAll")}
      </Button>
      <Button
        size="sm"
        variant={compact ? "ghost" : "secondary"}
        disabled={Boolean(busy) || behindCount === 0}
        loading={busy === "pull"}
        onClick={() => void runBulk("pull")}
      >
        {compact
          ? t("pulse.pullBehind")
          : t("pulse.pullBehindCount", { count: behindCount })}
      </Button>
      <Button
        size="sm"
        variant={compact ? "ghost" : "primary"}
        disabled={Boolean(busy) || aheadCount === 0}
        loading={busy === "push"}
        onClick={() => void runBulk("push")}
      >
        {compact
          ? t("pulse.pushAhead")
          : t("pulse.pushAheadCount", { count: aheadCount })}
      </Button>
    </div>
  );

  const stashDialog = (
    <Dialog
      open={stashPrompt !== null}
      title={t("pulse.stashPullTitle")}
      description={t("pulse.stashPullBody")}
      onClose={() => {
        if (!busy) setStashPrompt(null);
      }}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={Boolean(busy)}
            onClick={() => setStashPrompt(null)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            loading={busy === "pull"}
            onClick={() => {
              const targets =
                stashPrompt?.map((r) => ({
                  id: r.repositoryId,
                  name: r.name,
                })) ?? [];
              setStashPrompt(null);
              void runBulk("pull", { stashAndPull: true, targets });
            }}
          >
            {t("pulse.stashAndPull")}
          </Button>
        </>
      }
    >
      <ul className="max-h-40 space-y-1 overflow-auto text-[11px] text-[var(--color-text-muted)]">
        {(stashPrompt ?? []).map((result) => (
          <li key={result.repositoryId} className="truncate">
            {result.name}
          </li>
        ))}
      </ul>
    </Dialog>
  );

  if (compact) {
    if (attention.length === 0) {
      return null;
    }

    return (
      <>
        <section
          data-tour="tour-workspace-pulse"
          className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                {t("pulse.needsAttention")}
              </p>
              <p className="mt-0.5 text-[12px] text-[var(--color-text-muted)]">
                {conflictCount > 0
                  ? t("pulse.withConflicts", { count: conflictCount })
                  : behindCount > 0
                    ? t("pulse.behindRemote", { count: behindCount })
                    : aheadCount > 0
                      ? t("pulse.unpushed", { count: aheadCount })
                      : dirtyCount > 0
                        ? t("pulse.withDirty", { count: dirtyCount })
                        : t("pulse.scanning")}
              </p>
            </div>
            <button
              type="button"
              className="text-[11px] text-[var(--color-accent)] hover:underline"
              onClick={() => setShowBulk((v) => !v)}
            >
              {showBulk ? t("pulse.hideSync") : t("pulse.bulkSync")}
            </button>
          </div>

          {showBulk ? (
            <div className="border-t border-[var(--color-border)] px-4 py-2.5">
              {syncButtons}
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
                        ? `${sync.conflicted}!`
                        : sync.behind > 0
                          ? `${sync.behind}↓`
                          : sync.ahead > 0
                            ? `${sync.ahead}↑`
                            : sync.dirty
                              ? "•"
                              : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        {stashDialog}
      </>
    );
  }

  return (
    <>
      <section
        data-tour="tour-workspace-pulse"
        className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              {t("pulse.title")}
            </p>
            <p className="mt-1 text-sm text-[var(--color-text)]">{t("pulse.subtitle")}</p>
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
                {t("pulse.score")}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-2 px-4 py-3 sm:grid-cols-4">
          <PulseStat label={t("pulse.behind")} value={behindCount} warn={behindCount > 0} />
          <PulseStat label={t("pulse.ahead")} value={aheadCount} warn={aheadCount > 0} />
          <PulseStat label={t("pulse.dirty")} value={dirtyCount} />
          <PulseStat
            label={t("pulse.conflicts")}
            value={conflictCount}
            warn={conflictCount > 0}
            danger={conflictCount > 0}
          />
        </div>

        <div className="border-t border-[var(--color-border)] px-4 py-3">{syncButtons}</div>

        {attention.length > 0 ? (
          <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
            {attention.map(({ repo, sync }) => (
              <li key={repo.id}>
                <div className="flex items-center gap-2 px-4 py-2">
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-start text-sm text-[var(--color-text)] hover:underline"
                    onClick={() => onOpenRepository(repo.id)}
                  >
                    {repo.name}
                  </button>
                  <span className="shrink-0 forge-mono text-[11px] text-[var(--color-text-muted)]">
                    {sync.conflicted > 0
                      ? `${sync.conflicted}!`
                      : sync.behind > 0
                        ? `${sync.behind}↓`
                        : sync.ahead > 0
                          ? `${sync.ahead}↑`
                          : sync.dirty
                            ? "•"
                            : ""}
                  </span>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-1.5 text-[10px]"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void runBulk("fetch", {
                          targets: [{ id: repo.id, name: repo.name }],
                        })
                      }
                    >
                      {t("common.fetch")}
                    </Button>
                    {sync.behind > 0 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[10px]"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          void runBulk("pull", {
                            targets: [{ id: repo.id, name: repo.name }],
                          })
                        }
                      >
                        {t("common.pull")}
                      </Button>
                    ) : null}
                    {sync.ahead > 0 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[10px]"
                        disabled={Boolean(busy)}
                        onClick={() =>
                          void runBulk("push", {
                            targets: [{ id: repo.id, name: repo.name }],
                          })
                        }
                      >
                        {t("common.push")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-[var(--color-border)] px-4 py-3 text-[12px] text-[var(--color-text-muted)]">
            {t("pulse.allCalm")}
          </p>
        )}
      </section>
      {stashDialog}
    </>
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
