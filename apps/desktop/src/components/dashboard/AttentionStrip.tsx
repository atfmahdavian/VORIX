import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Repository } from "@gitmanager/shared-types";
import { cn } from "@gitmanager/ui";
import { ArrowDownIcon, ArrowUpIcon } from "@/components/shell/TreeIcons";
import { useLibrarySyncStatuses } from "@/hooks/queries";

/**
 * The one thing a dashboard must answer: which repository needs me now?
 * Reads the same status queries the library uses, so it costs no new calls.
 */
export function AttentionStrip({
  repositories,
  onOpen,
}: {
  repositories: Repository[];
  onOpen: (repositoryId: string) => void;
}) {
  const { t } = useTranslation();
  const ids = useMemo(() => repositories.map((repo) => repo.id), [repositories]);
  const { byId } = useLibrarySyncStatuses(ids);

  const rows = useMemo(
    () =>
      repositories
        .map((repo) => ({ repo, status: byId[repo.id] }))
        .filter(({ status }) => {
          if (!status) return false;
          return (
            status.behind > 0 ||
            status.ahead > 0 ||
            status.dirty ||
            (status.conflicted ?? 0) > 0
          );
        }),
    [repositories, byId],
  );

  const totals = useMemo(() => {
    let behind = 0;
    let ahead = 0;
    let dirty = 0;
    let conflicts = 0;
    for (const { status } of rows) {
      if (!status) continue;
      if (status.behind > 0) behind += 1;
      if (status.ahead > 0) ahead += 1;
      if (status.dirty) dirty += 1;
      if ((status.conflicted ?? 0) > 0) conflicts += 1;
    }
    return { behind, ahead, dirty, conflicts };
  }, [rows]);

  if (repositories.length === 0) return null;

  const pills = [
    { id: "conflicts", label: t("dash.pillConflicts"), value: totals.conflicts, tone: "danger" },
    { id: "behind", label: t("dash.pillBehind"), value: totals.behind, tone: "neon" },
    { id: "dirty", label: t("dash.pillUncommitted"), value: totals.dirty, tone: "warning" },
    { id: "ahead", label: t("dash.pillToPush"), value: totals.ahead, tone: "accent" },
  ].filter((pill) => pill.value > 0);

  return (
    <section className="gm-glass rounded-[var(--radius-lg)] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            {t("dash.needsAttention")}
          </h2>
          <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
            {rows.length === 0
              ? t("dash.allClean", { count: repositories.length })
              : t("dash.someNeedLook", { count: rows.length, total: repositories.length })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {pills.length === 0 ? (
            <span className="rounded-full border border-[color-mix(in_srgb,var(--color-success)_40%,var(--color-border))] px-2 py-0.5 text-micro font-medium text-[var(--color-success)]">
              {t("dash.inSync")}
            </span>
          ) : (
            pills.map((pill) => (
              <span
                key={pill.id}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-micro font-medium tabular-nums",
                  pill.tone === "danger" &&
                    "border-[color-mix(in_srgb,var(--color-danger)_40%,var(--color-border))] text-[var(--color-danger)]",
                  pill.tone === "neon" &&
                    "border-[color-mix(in_srgb,var(--color-neon)_40%,var(--color-border))] text-[var(--color-neon)]",
                  pill.tone === "warning" &&
                    "border-[color-mix(in_srgb,var(--color-warning)_40%,var(--color-border))] text-[var(--color-warning)]",
                  pill.tone === "accent" &&
                    "border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-border))] text-[var(--color-accent)]",
                )}
              >
                {pill.value} {pill.label}
              </span>
            ))
          )}
        </div>
      </div>

      {rows.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {rows.slice(0, 6).map(({ repo, status }) => {
            if (!status) return null;
            return (
              <li key={repo.id}>
                <button
                  type="button"
                  className="gm-glass-chip flex max-w-[15rem] items-center gap-1.5 rounded-[var(--radius-md)] px-2 py-1 text-start transition-colors"
                  onClick={() => onOpen(repo.id)}
                  title={t("dash.openRepo", { name: repo.name })}
                >
                  <span className="min-w-0 truncate text-micro font-medium text-[var(--color-text)]">
                    {repo.name}
                  </span>
                  {(status.conflicted ?? 0) > 0 ? (
                    <span className="shrink-0 text-micro font-semibold text-[var(--color-danger)]">
                      {t("dash.conflictCount", { count: status.conflicted ?? 0 })}
                    </span>
                  ) : null}
                  {status.behind > 0 ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-micro font-semibold text-[var(--color-neon)]">
                      {status.behind}
                      <ArrowDownIcon />
                    </span>
                  ) : null}
                  {status.ahead > 0 ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-micro font-semibold text-[var(--color-accent)]">
                      {status.ahead}
                      <ArrowUpIcon />
                    </span>
                  ) : null}
                  {status.dirty ? (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-[var(--color-warning)]"
                      title={t("dash.uncommittedChanges")}
                    />
                  ) : null}
                </button>
              </li>
            );
          })}
          {rows.length > 6 ? (
            <li className="self-center text-micro text-[var(--color-text-subtle)]">
              {t("dash.moreCount", { count: rows.length - 6 })}
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
