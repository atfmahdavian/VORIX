import { useMemo, type ReactNode } from "react";
import type { RecentRepository, Repository, RepositoryGroup } from "@gitmanager/shared-types";
import { cn } from "@gitmanager/ui";
import { ResizableColumns } from "@/components/shell/ResizableColumns";

type LibraryVisualsProps = {
  repositories: Repository[];
  groups: RepositoryGroup[];
  recent: RecentRepository[];
  favoriteCount: number;
};

export function LibraryVisuals({
  repositories,
  groups,
  recent,
  favoriteCount,
}: LibraryVisualsProps) {
  const composition = useMemo(() => {
    const withRemote = repositories.filter((r) => Boolean(r.remoteUrl)).length;
    const localOnly = repositories.length - withRemote;
    const inFolder = repositories.filter((r) => r.groupId != null).length;
    const atRoot = repositories.length - inFolder;
    return { withRemote, localOnly, inFolder, atRoot, total: repositories.length };
  }, [repositories]);

  const activity = useMemo(() => buildWeekActivity(recent), [recent]);

  const folderBars = useMemo(() => {
    const counts = new Map<string, number>();
    for (const repo of repositories) {
      if (!repo.groupId) continue;
      counts.set(repo.groupId, (counts.get(repo.groupId) ?? 0) + 1);
    }
    const rows = groups
      .map((group) => ({
        id: group.id,
        name: group.name,
        count: counts.get(group.id) ?? 0,
      }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const max = Math.max(1, ...rows.map((r) => r.count));
    return { rows, max, unfiled: composition.atRoot };
  }, [groups, repositories, composition.atRoot]);

  if (repositories.length === 0) return null;

  const favoriteShare =
    composition.total === 0 ? 0 : Math.round((favoriteCount / composition.total) * 100);

  return (
    <ResizableColumns
      storageKey="dashboard-visuals"
      stackBelow={900}
      className="min-h-0"
      panes={[
        {
          id: "mix",
          defaultSize: 300,
          minSize: 220,
          maxSize: 480,
          className: "!border-e-0 bg-transparent pe-2",
          children: (
            <VisualPanel title="Library mix" subtitle="Remote vs local-only">
              <DonutChart
                segments={[
                  {
                    label: "With remote",
                    value: composition.withRemote,
                    color: "var(--color-accent)",
                  },
                  {
                    label: "Local only",
                    value: composition.localOnly,
                    color: "var(--color-neon)",
                  },
                ]}
                centerLabel={String(composition.total)}
                centerHint="repos"
              />
              <Legend
                items={[
                  {
                    label: "With remote",
                    value: composition.withRemote,
                    color: "var(--color-accent)",
                  },
                  {
                    label: "Local only",
                    value: composition.localOnly,
                    color: "var(--color-neon)",
                  },
                ]}
              />
            </VisualPanel>
          ),
        },
        {
          id: "rhythm",
          defaultSize: 300,
          minSize: 220,
          maxSize: 520,
          className: "!border-e-0 bg-transparent px-1",
          children: (
            <VisualPanel title="Open rhythm" subtitle="Last 7 days">
              <ActivityBars days={activity} />
              <p className="mt-3 text-[10px] text-[var(--color-text-subtle)]">
                Opens tracked from Recent · peak{" "}
                <span className="font-medium text-[var(--color-text-muted)]">
                  {Math.max(0, ...activity.map((d) => d.count))}
                </span>
              </p>
            </VisualPanel>
          ),
        },
        {
          id: "placement",
          defaultSize: 320,
          flex: true,
          minSize: 240,
          className: "!border-e-0 bg-transparent ps-2",
          children: (
            <VisualPanel title="Placement" subtitle="Folders vs root">
              <StackMeter
                segments={[
                  {
                    label: "In folders",
                    value: composition.inFolder,
                    color: "var(--color-accent)",
                  },
                  {
                    label: "At root",
                    value: composition.atRoot,
                    color: "var(--color-neon)",
                  },
                ]}
              />
              <div className="mt-4 space-y-2">
                {folderBars.rows.length === 0 ? (
                  <p className="text-[11px] text-[var(--color-text-subtle)]">
                    No folder assignments yet — drag repos onto folders in the sidebar.
                  </p>
                ) : (
                  folderBars.rows.map((row) => (
                    <BarRow
                      key={row.id}
                      label={row.name}
                      value={row.count}
                      max={folderBars.max}
                      tone="accent"
                    />
                  ))
                )}
                {folderBars.unfiled > 0 ? (
                  <BarRow
                    label="Root"
                    value={folderBars.unfiled}
                    max={Math.max(folderBars.max, folderBars.unfiled)}
                    tone="neon"
                  />
                ) : null}
              </div>
              <p className="mt-3 text-[10px] text-[var(--color-text-subtle)]">
                Favorites cover{" "}
                <span className="font-medium text-[var(--color-text-muted)]">
                  {favoriteShare}%
                </span>{" "}
                of the library
              </p>
            </VisualPanel>
          ),
        },
      ]}
    />
  );
}

function VisualPanel({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-3.5 shadow-[var(--shadow-sm)]",
        className,
      )}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          {title}
        </h2>
        <span className="truncate text-[10px] text-[var(--color-text-subtle)]">{subtitle}</span>
      </div>
      {children}
    </div>
  );
}

function DonutChart({
  segments,
  centerLabel,
  centerHint,
}: {
  segments: { label: string; value: number; color: string }[];
  centerLabel: string;
  centerHint: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 34;
  const stroke = 8;
  const c = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative mx-auto flex size-[7.5rem] items-center justify-center">
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden className="gm-dash-donut">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--color-bg-muted)"
          strokeWidth={stroke}
        />
        {segments.map((segment) => {
          const len = (segment.value / total) * c;
          const el = (
            <circle
              key={segment.label}
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={stroke}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform="rotate(-90 60 60)"
              className="gm-dash-arc"
            />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-semibold tracking-tight text-[var(--color-text)]">
          {centerLabel}
        </span>
        <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          {centerHint}
        </span>
      </div>
    </div>
  );
}

function Legend({
  items,
}: {
  items: { label: string; value: number; color: string }[];
}) {
  return (
    <ul className="mt-3 space-y-1.5">
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]"
        >
          <span className="inline-flex items-center gap-2">
            <span
              className="size-2 rounded-[2px]"
              style={{ background: item.color }}
              aria-hidden
            />
            {item.label}
          </span>
          <span className="forge-mono text-[var(--color-text)]">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

function ActivityBars({
  days,
}: {
  days: { key: string; label: string; count: number }[];
}) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div
      className="flex h-28 items-end gap-1.5"
      role="img"
      aria-label="Repository opens over the last seven days"
    >
      {days.map((day) => {
        const height = Math.max(day.count === 0 ? 4 : 10, Math.round((day.count / max) * 100));
        return (
          <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="forge-mono text-[9px] text-[var(--color-text-subtle)]">
              {day.count || ""}
            </span>
            <div className="flex h-20 w-full items-end justify-center rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)]/55 px-1 pb-1">
              <div
                className="gm-dash-bar w-full max-w-[1.1rem] rounded-[3px]"
                style={{
                  height: `${height}%`,
                  background:
                    day.count === 0
                      ? "color-mix(in srgb, var(--color-border-strong) 55%, transparent)"
                      : "var(--gradient-brand)",
                }}
                title={`${day.label}: ${day.count}`}
              />
            </div>
            <span className="text-[9px] font-medium uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
              {day.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StackMeter({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  return (
    <div>
      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]"
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}
      >
        {segments.map((segment) =>
          segment.value === 0 ? null : (
            <div
              key={segment.label}
              className="h-full transition-[width] duration-300"
              style={{
                width: `${(segment.value / total) * 100}%`,
                background: segment.color,
              }}
              title={`${segment.label}: ${segment.value}`}
            />
          ),
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {segments.map((segment) => (
          <span
            key={segment.label}
            className="inline-flex items-center gap-1.5 text-[10px] text-[var(--color-text-subtle)]"
          >
            <span className="size-1.5 rounded-full" style={{ background: segment.color }} />
            {segment.label}{" "}
            <span className="forge-mono text-[var(--color-text-muted)]">{segment.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  tone: "accent" | "neon";
}) {
  const width = Math.max(6, Math.round((value / max) * 100));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <div className="min-w-0">
        <div className="mb-1 truncate text-[11px] text-[var(--color-text-muted)]">{label}</div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]">
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${width}%`,
              background:
                tone === "accent" ? "var(--color-accent)" : "var(--color-neon)",
            }}
          />
        </div>
      </div>
      <span className="forge-mono text-[11px] text-[var(--color-text)]">{value}</span>
    </div>
  );
}

function buildWeekActivity(recent: RecentRepository[]) {
  const today = startOfLocalDay(new Date());
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return {
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString(undefined, { weekday: "narrow" }),
      count: 0,
    };
  });
  const byKey = new Map(days.map((d) => [d.key, d]));
  for (const entry of recent) {
    const opened = new Date(entry.openedAt);
    if (Number.isNaN(opened.getTime())) continue;
    const key = startOfLocalDay(opened).toISOString().slice(0, 10);
    const bucket = byKey.get(key);
    if (bucket) bucket.count += 1;
  }
  return days;
}

function startOfLocalDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}
