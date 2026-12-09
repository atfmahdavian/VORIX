import { useEffect, useState } from "react";
import type { Repository } from "@gitmanager/shared-types";
import { EmptyState, LoadingState } from "@gitmanager/ui";
import { formatDualCalendarDate } from "@/lib/commit-date";
import { nativeApi } from "@/services/native";

export interface TimelineEvent {
  repositoryId: string;
  repositoryName: string;
  hash: string;
  shortHash: string;
  subject: string;
  authorName: string;
  authoredAt: string;
}

export interface WorkspaceTimelineProps {
  repositories: Repository[];
  onOpenCommit: (repositoryId: string, hash: string) => void;
}

const PER_REPO = 4;
const MAX_EVENTS = 24;

export function WorkspaceTimeline({
  repositories,
  onOpenCommit,
}: WorkspaceTimelineProps) {
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (repositories.length === 0) {
        setEvents([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        // Cap fan-out so large workspaces stay responsive.
        const slice = repositories.slice(0, 20);
        const pages = await Promise.all(
          slice.map(async (repo) => {
            try {
              const page = await nativeApi.listRepositoryCommits(repo.id, {
                limit: PER_REPO,
              });
              return page.commits.map((commit) => ({
                repositoryId: repo.id,
                repositoryName: repo.name,
                hash: commit.hash,
                shortHash: commit.shortHash,
                subject: commit.subject,
                authorName: commit.authorName,
                authoredAt: commit.authoredAt,
              }));
            } catch {
              return [] as TimelineEvent[];
            }
          }),
        );
        if (cancelled) return;
        const merged = pages
          .flat()
          .sort(
            (a, b) =>
              new Date(b.authoredAt).getTime() - new Date(a.authoredAt).getTime(),
          )
          .slice(0, MAX_EVENTS);
        setEvents(merged);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load timeline");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [repositories]);

  return (
    <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]">
      <div className="border-b border-[var(--color-border)] px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          Cross-repo timeline
        </p>
        <p className="mt-1 text-sm text-[var(--color-text)]">
          One stream across your workspace — Gregorian + شمسی on every commit.
        </p>
      </div>
      {loading ? (
        <div className="p-4">
          <LoadingState label="Scanning repositories…" />
        </div>
      ) : error ? (
        <div className="p-4">
          <EmptyState compact title="Timeline unavailable" description={error} />
        </div>
      ) : events.length === 0 ? (
        <div className="p-4">
          <EmptyState compact title="No recent commits" description="" />
        </div>
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {events.map((event) => {
            const dates = formatDualCalendarDate(event.authoredAt);
            return (
              <li key={`${event.repositoryId}-${event.hash}`}>
                <button
                  type="button"
                  className="flex w-full flex-col gap-1 px-4 py-2.5 text-start hover:bg-[var(--color-bg-subtle)]"
                  onClick={() => onOpenCommit(event.repositoryId, event.hash)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm text-[var(--color-text)]">
                      {event.subject}
                    </p>
                    <span className="shrink-0 forge-mono text-[10px] text-[var(--color-accent)]">
                      {event.shortHash}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
                    <span className="font-medium text-[var(--color-text)]">
                      {event.repositoryName}
                    </span>
                    <span>·</span>
                    <span>{event.authorName}</span>
                    <span>·</span>
                    <span>{dates.gregorian}</span>
                    <span dir="rtl">{dates.jalali}</span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
