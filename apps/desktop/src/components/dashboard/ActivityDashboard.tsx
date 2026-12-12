import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ContributorActivity,
  RecentRepository,
  Repository,
  RepositoryGroup,
} from "@gitmanager/shared-types";
import { EmptyState, LoadingState, cn } from "@gitmanager/ui";
import { CartoonSpider } from "@/components/art/CartoonSpider";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { ContributorActivityPanel } from "@/components/dashboard/ContributorActivity";
import { LibraryVisuals } from "@/components/dashboard/LibraryVisuals";
import { WorkspaceTimeline } from "@/components/dashboard/WorkspaceTimeline";
import { ResolvedGitAvatar } from "@/components/repository/GitProfileCard";
import { formatDualCalendarDate } from "@/lib/commit-date";
import { nativeApi } from "@/services/native";

type DashEvent = {
  repositoryId: string;
  repositoryName: string;
  hash: string;
  shortHash: string;
  subject: string;
  authorName: string;
  authorEmail: string;
  authoredAt: string;
};

type ActivityDashboardProps = {
  repositories: Repository[];
  groups: RepositoryGroup[];
  recent: RecentRepository[];
  favoriteCount: number;
  contributors: ContributorActivity[];
  contributorsLoading?: boolean;
  contributorsError?: string | null;
  scannedRepos?: number;
  totalRepos?: number;
  onOpenCommit: (repositoryId: string, hash: string) => void;
};

const PER_REPO = 5;
const MAX_EVENTS = 18;

export function ActivityDashboard({
  repositories,
  groups,
  recent,
  favoriteCount,
  contributors,
  contributorsLoading,
  contributorsError,
  scannedRepos,
  totalRepos,
  onOpenCommit,
}: ActivityDashboardProps) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<DashEvent[]>([]);
  const today = formatDualCalendarDate(new Date().toISOString());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (repositories.length === 0) {
        setEvents([]);
        return;
      }
      setLoading(true);
      try {
        const slice = repositories.slice(0, 24);
        const pages = await Promise.all(
          slice.map(async (repo) => {
            try {
              const page = await nativeApi.listRepositoryCommits(repo.id, {
                limit: PER_REPO,
              });
              return page.commits.map(
                (commit): DashEvent => ({
                  repositoryId: repo.id,
                  repositoryName: repo.name,
                  hash: commit.hash,
                  shortHash: commit.shortHash,
                  subject: commit.subject,
                  authorName: commit.authorName,
                  authorEmail: commit.authorEmail,
                  authoredAt: commit.authoredAt,
                }),
              );
            } catch {
              return [] as DashEvent[];
            }
          }),
        );
        if (cancelled) return;
        setEvents(
          pages
            .flat()
            .sort(
              (a, b) =>
                new Date(b.authoredAt).getTime() - new Date(a.authoredAt).getTime(),
            )
            .slice(0, MAX_EVENTS),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [repositories]);

  const stats = useMemo(() => {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const commitsToday = events.filter(
      (event) => new Date(event.authoredAt).getTime() >= dayStart.getTime(),
    ).length;
    const authors = new Set(events.map((event) => event.authorName.trim().toLowerCase()));
    const activeRepos = new Set(events.map((event) => event.repositoryId)).size;
    return {
      commitsToday,
      authors: authors.size,
      activeRepos,
      totalRepos: repositories.length,
      favorites: favoriteCount,
    };
  }, [events, repositories.length, favoriteCount]);

  const hourHeat = useMemo(() => buildHourHeat(events), [events]);

  const radarAxes = useMemo(() => {
    const remoteCount = repositories.filter((r) => Boolean(r.remoteUrl)).length;
    const normalize = (value: number, ceiling: number) =>
      Math.min(1, ceiling <= 0 ? 0 : value / ceiling);
    return [
      { label: t("dash.radarRepos"), value: normalize(stats.totalRepos, 40) },
      {
        label: t("dash.radarActive"),
        value: normalize(stats.activeRepos, Math.max(8, stats.totalRepos)),
      },
      { label: t("dash.radarCommits"), value: normalize(events.length, MAX_EVENTS) },
      { label: t("dash.radarAuthors"), value: normalize(stats.authors, 12) },
      { label: t("dash.radarRemote"), value: normalize(remoteCount, Math.max(1, stats.totalRepos)) },
      { label: t("dash.radarStars"), value: normalize(favoriteCount, Math.max(6, stats.totalRepos)) },
    ];
  }, [repositories, stats, events.length, favoriteCount, t]);

  return (
    <div className="gm-glass gm-soft-in relative space-y-5 overflow-hidden rounded-[calc(var(--radius-xl)+4px)] p-4 sm:p-5">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div
          className="absolute -end-10 -top-16 size-56 rounded-full opacity-50"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-accent) 28%, transparent), transparent 70%)",
          }}
        />
        <div
          className="absolute -start-8 bottom-10 size-40 rounded-full opacity-40"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--color-neon) 22%, transparent), transparent 70%)",
          }}
        />
        <CartoonSpider
          uid="dash-orbit"
          path="orbit"
          size={52}
          className="absolute end-3 top-3 opacity-80"
          title=""
        />
        <CartoonSpider
          uid="dash-crawl"
          path="crawl"
          size={40}
          className="absolute bottom-6 start-4 opacity-55"
          title=""
        />
        <CartoonSpider
          uid="dash-corner"
          path="corner"
          size={34}
          className="absolute end-8 bottom-10 opacity-45"
          title=""
        />
      </div>

      <header className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="gm-glass-chip inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-micro font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)]">
            <span
              className="gm-pulse-dot size-1.5 rounded-full"
              style={{ background: "var(--gradient-brand)" }}
            />
            {t("dash.cockpit")}
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-[var(--color-text)]">
            {t("dash.pulseTitle")}
          </h2>
          <p className="mt-1 text-caption text-[var(--color-text-muted)]">
            {today.gregorian}
            <span className="mx-1.5 text-[var(--color-text-subtle)]">·</span>
            <span dir="rtl">{today.jalali}</span>
          </p>
        </div>
        <VorixMotionArt
          variant="constellation"
          className="h-10 w-40 max-w-full opacity-80"
          title={t("dash.constellation")}
        />
      </header>

      <div className="gm-stagger relative grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatChip
          label={t("dash.statRepos")}
          value={String(stats.totalRepos)}
          hint={t("dash.statReposHint")}
        />
        <StatChip
          label={t("dash.statCommitsToday")}
          value={String(stats.commitsToday)}
          hint={t("dash.statCommitsTodayHint")}
          accent
        />
        <StatChip
          label={t("dash.statActive")}
          value={String(stats.activeRepos)}
          hint={t("dash.statActiveHint")}
        />
        <StatChip
          label={t("dash.statAuthors")}
          value={String(stats.authors)}
          hint={t("dash.statAuthorsHint")}
        />
      </div>

      <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="gm-glass overflow-hidden rounded-[var(--radius-lg)]">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-3.5 py-2.5">
            <div className="space-y-0.5">
              <p className="text-micro font-semibold uppercase leading-5 tracking-[0.1em] text-[var(--color-text-subtle)]">
                {t("dash.latestCommits")}
              </p>
              <p className="text-micro leading-5 text-[var(--color-text-muted)]">
                {t("dash.latestCommitsHint")}
              </p>
            </div>
            <CartoonSpider uid="dash-perch" path="perch" size={28} className="opacity-70" title="" />
          </div>
          {loading ? (
            <div className="p-4">
              <LoadingState label={t("dash.gathering")} />
            </div>
          ) : events.length === 0 ? (
            <div className="p-4">
              <EmptyState compact title={t("dash.noRecentCommits")} />
            </div>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-[var(--color-border)] overflow-auto forge-scroll">
              {events.map((event) => {
                const dates = formatDualCalendarDate(event.authoredAt);
                return (
                  <li key={`${event.repositoryId}-${event.hash}`}>
                    <button
                      type="button"
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-start transition-colors hover:bg-[var(--color-bg-subtle)]"
                      onClick={() => onOpenCommit(event.repositoryId, event.hash)}
                    >
                      <ResolvedGitAvatar
                        name={event.authorName}
                        email={event.authorEmail}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-body-sm font-medium text-[var(--color-text)]">
                            {event.subject}
                          </span>
                          <span className="shrink-0 forge-mono text-micro text-[var(--color-accent)]">
                            {event.shortHash}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-micro text-[var(--color-text-muted)]">
                          <span className="font-medium text-[var(--color-text)]">
                            {event.repositoryName}
                          </span>
                          <span>·</span>
                          <span>{event.authorName}</span>
                          <span>·</span>
                          <span>{dates.gregorian}</span>
                          <span dir="rtl">{dates.jalali}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="gm-glass rounded-[var(--radius-lg)] px-3.5 py-3">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                {t("dash.commitHours")}
              </h3>
              <span className="text-micro text-[var(--color-text-subtle)]">
                {t("dash.lastStream")}
              </span>
            </div>
            <HourHeatmap buckets={hourHeat} />
            <p className="mt-2 text-micro text-[var(--color-text-subtle)]">
              {t("dash.commitHoursHint")}
            </p>
          </section>

          <section className="gm-glass relative overflow-hidden rounded-[var(--radius-lg)] px-3.5 py-3">
            <CartoonSpider
              uid="dash-insights"
              path="orbit"
              size={36}
              className="absolute -end-1 -top-1 opacity-40"
              title=""
            />
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                {t("dash.spiderPulse")}
              </h3>
              <span className="text-micro text-[var(--color-text-subtle)]">
                {t("dash.spiderMeta", { folders: groups.length, recent: recent.length })}
              </span>
            </div>
            <ActivityRadar axes={radarAxes} />
          </section>
        </div>
      </div>

      <div className="relative">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
            {t("dash.libraryCharts")}
          </h3>
          <CartoonSpider uid="dash-charts" path="perch" size={24} className="opacity-60" title="" />
        </div>
        <LibraryVisuals
          repositories={repositories}
          groups={groups}
          recent={recent}
          favoriteCount={favoriteCount}
        />
      </div>

      <div className="relative grid gap-4 lg:grid-cols-2">
        <div className="relative min-w-0">
          <CartoonSpider
            uid="dash-timeline"
            path="crawl"
            size={30}
            className="absolute -top-2 end-2 z-[1] opacity-50"
            title=""
          />
          <WorkspaceTimeline
            repositories={repositories}
            onOpenCommit={onOpenCommit}
          />
        </div>
        <div className="relative min-w-0">
          <CartoonSpider
            uid="dash-people"
            path="orbit"
            size={30}
            className="absolute -top-2 end-2 z-[1] opacity-50"
            title=""
          />
          <ContributorActivityPanel
            contributors={contributors}
            loading={contributorsLoading}
            error={contributorsError}
            scannedRepos={scannedRepos}
            totalRepos={totalRepos}
          />
        </div>
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "gm-glass-chip rounded-[var(--radius-lg)] px-3 py-2.5 transition-[transform,box-shadow] duration-[var(--motion-normal)] ease-[var(--motion-ease)] hover:-translate-y-0.5",
        accent &&
          "border-[color-mix(in_srgb,var(--color-accent)_40%,var(--glass-border))] shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_18%,transparent)]",
      )}
    >
      <p className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-text)]">{value}</p>
      <p className="mt-0.5 text-micro text-[var(--color-text-subtle)]">{hint}</p>
    </div>
  );
}

function buildHourHeat(events: DashEvent[]) {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
  for (const event of events) {
    const date = new Date(event.authoredAt);
    if (Number.isNaN(date.getTime())) continue;
    buckets[date.getHours()]!.count += 1;
  }
  return buckets;
}

function HourHeatmap({ buckets }: { buckets: { hour: number; count: number }[] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div
      className="grid grid-cols-12 gap-1"
      role="img"
      aria-label={t("dash.heatAria")}
    >
      {buckets.map((bucket) => {
        const intensity = bucket.count === 0 ? 0 : 0.42 + (bucket.count / max) * 0.58;
        return (
          <div
            key={bucket.hour}
            className="aspect-square rounded-[3px] transition-[transform,filter] duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:scale-110 hover:brightness-110"
            title={`${bucket.hour}:00 · ${bucket.count}`}
            style={{
              background:
                bucket.count === 0
                  ? "color-mix(in srgb, var(--color-bg-muted) 62%, transparent)"
                  : `color-mix(in srgb, var(--color-accent) ${Math.round(intensity * 100)}%, var(--color-bg-muted))`,
              boxShadow:
                bucket.count === 0
                  ? "inset 0 0 0 1px color-mix(in srgb, var(--color-border) 60%, transparent)"
                  : "inset 0 1px 0 color-mix(in srgb, #ffffff 22%, transparent)",
            }}
          />
        );
      })}
    </div>
  );
}

function ActivityRadar({
  axes,
}: {
  axes: { label: string; value: number }[];
}) {
  const { t } = useTranslation();
  const size = 200;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 68;
  const levels = [0.33, 0.66, 1];

  const pointAt = (index: number, value: number) => {
    const angle = -Math.PI / 2 + (index / axes.length) * Math.PI * 2;
    const r = radius * Math.max(0.08, value);
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      lx: cx + Math.cos(angle) * (radius + 18),
      ly: cy + Math.sin(angle) * (radius + 18),
    };
  };

  const polygon = axes
    .map((axis, index) => {
      const p = pointAt(index, axis.value);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  return (
    <div className="flex justify-center py-1">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-[11.5rem] w-[11.5rem]"
        role="img"
        aria-label={t("dash.radarAria")}
      >
        {levels.map((level) => (
          <polygon
            key={level}
            points={axes
              .map((_, index) => {
                const p = pointAt(index, level);
                return `${p.x},${p.y}`;
              })
              .join(" ")}
            fill="none"
            stroke="color-mix(in srgb, var(--color-border) 70%, var(--color-accent))"
            strokeWidth="1"
          />
        ))}
        {axes.map((_, index) => {
          const tip = pointAt(index, 1);
          return (
            <line
              key={index}
              x1={cx}
              y1={cy}
              x2={tip.x}
              y2={tip.y}
              stroke="color-mix(in srgb, var(--color-border) 70%, var(--color-accent))"
              strokeWidth="1"
            />
          );
        })}
        <polygon
          points={polygon}
          fill="color-mix(in srgb, var(--color-accent) 34%, transparent)"
          stroke="var(--color-accent)"
          strokeWidth="1.5"
        />
        {axes.map((axis, index) => {
          const p = pointAt(index, axis.value);
          const label = pointAt(index, 1);
          return (
            <g key={axis.label}>
              <circle cx={p.x} cy={p.y} r="2.5" fill="var(--color-neon, var(--color-accent))" />
              <text
                x={label.lx}
                y={label.ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="var(--color-text-muted)"
                fontSize="9"
                fontWeight="600"
              >
                {axis.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
