import type { FileDiff, GitIdentity } from "@gitmanager/shared-types";
import { Button, EmptyState, Input, LoadingState } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import {
  GitProfileAvatar,
  GitProfileCard,
} from "@/components/repository/GitProfileCard";
import { ResizableColumns } from "@/components/shell/ResizableColumns";
import { formatDualCalendarDate } from "@/lib/commit-date";
import { nativeApi } from "@/services/native";

type CommitRow = Awaited<
  ReturnType<typeof nativeApi.listRepositoryCommits>
>["commits"][number];

export interface HistoryModeProps {
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  error?: string | null;
  commits: CommitRow[];
  selectedCommit: string | null;
  onSelectCommit: (hash: string) => void;
  selectedPath: string | null;
  onSelectPath: (path: string) => void;
  commitFiles: { path: string; status: string }[] | undefined;
  diff: FileDiff | undefined;
  diffLoading: boolean;
  onLoadMore: () => void;
  hasMore: boolean;
  loadingMore?: boolean;
  identity?: GitIdentity | null;
  identityLoading?: boolean;
}

export function HistoryMode({
  search,
  onSearch,
  loading,
  error = null,
  commits,
  selectedCommit,
  onSelectCommit,
  selectedPath,
  onSelectPath,
  commitFiles,
  diff,
  diffLoading,
  onLoadMore,
  hasMore,
  loadingMore = false,
  identity = null,
  identityLoading = false,
}: HistoryModeProps) {
  const activeCommit =
    commits.find((commit) => commit.hash === selectedCommit) ?? null;
  const activeDates = activeCommit
    ? formatDualCalendarDate(activeCommit.authoredAt)
    : null;

  return (
    <ResizableColumns
      storageKey="history"
      className="min-h-0 flex-1"
      panes={[
        {
          id: "commits",
          defaultSize: 288,
          minSize: 220,
          maxSize: 480,
          children: (
            <>
              <div className="relative shrink-0 space-y-2 overflow-hidden border-b border-[var(--color-border)] p-2">
                <VorixMotionArt
                  variant="comet"
                  className="pointer-events-none absolute -end-2 top-0 h-12 w-36 opacity-45"
                  title="Comet trail — commit history"
                />
                <GitProfileCard
                  identity={identity}
                  loading={identityLoading}
                  compact
                />
                <Input
                  placeholder="Search commits…"
                  value={search}
                  onChange={(e) => onSearch(e.target.value)}
                />
              </div>
              {loading ? (
                <LoadingState className="p-4" label="Loading history…" />
              ) : error ? (
                <div className="p-3">
                  <EmptyState
                    compact
                    title="Could not load history"
                    description={error}
                  />
                </div>
              ) : commits.length === 0 ? (
                <div className="p-3">
                  <EmptyState
                    compact
                    title={search.trim() ? "No matching commits" : "No commits yet"}
                    description={
                      search.trim()
                        ? "Try a shorter search."
                        : "Commits on this branch will appear here."
                    }
                  />
                </div>
              ) : (
                <ul className="forge-scroll min-h-0 flex-1 overflow-auto">
                  {commits.map((commit) => {
                    const active = selectedCommit === commit.hash;
                    const dates = formatDualCalendarDate(commit.authoredAt);
                    return (
                      <li key={commit.hash}>
                        <button
                          type="button"
                          className={`w-full border-b border-[var(--color-border)] px-3 py-2 text-start transition-colors ${
                            active
                              ? "bg-[var(--color-selection)]"
                              : "hover:bg-[var(--color-bg-subtle)]"
                          }`}
                          onClick={() => onSelectCommit(commit.hash)}
                        >
                          <div className="flex items-start gap-2">
                            <GitProfileAvatar
                              name={commit.authorName}
                              email={commit.authorEmail}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="min-w-0 truncate text-[13px] font-medium text-[var(--color-text)]">
                                  {commit.subject}
                                </p>
                                <span className="shrink-0 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                                  {commit.shortHash}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
                                {commit.authorName}
                              </p>
                              <p
                                className="mt-0.5 truncate text-[10px] text-[var(--color-text-subtle)]"
                                title={dates.detail}
                              >
                                <span className="text-[var(--color-text-muted)]">
                                  {dates.gregorian}
                                </span>
                                <span className="mx-1 opacity-50">·</span>
                                <span dir="rtl" className="inline-block">
                                  {dates.jalali}
                                </span>
                              </p>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {hasMore ? (
                <div className="shrink-0 border-t border-[var(--color-border)] p-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={loadingMore}
                    disabled={loadingMore}
                    onClick={() => void onLoadMore()}
                  >
                    Load more
                  </Button>
                </div>
              ) : null}
            </>
          ),
        },
        {
          id: "detail",
          defaultSize: 560,
          flex: true,
          minSize: 280,
          children: selectedCommit && activeCommit && activeDates ? (
            <>
              <div className="shrink-0 space-y-2 border-b border-[var(--color-border)] px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-[var(--color-text)]">
                      {activeCommit.subject}
                    </p>
                    {activeCommit.body ? (
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                        {activeCommit.body}
                      </p>
                    ) : null}
                  </div>
                  <span className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 forge-mono text-[10px] text-[var(--color-accent)]">
                    {activeCommit.shortHash}
                  </span>
                </div>

                <div className="flex items-start gap-2">
                  <GitProfileAvatar
                    name={activeCommit.authorName}
                    email={activeCommit.authorEmail}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-[11px] text-[var(--color-text)]">
                      {activeCommit.authorName}
                      {activeCommit.authorEmail ? (
                        <span className="text-[var(--color-text-subtle)]">
                          {" "}
                          &lt;{activeCommit.authorEmail}&gt;
                        </span>
                      ) : null}
                    </p>
                    <div className="grid gap-1 text-[10px] leading-relaxed text-[var(--color-text-muted)] sm:grid-cols-2">
                      <p>
                        <span className="font-semibold uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
                          Gregorian
                        </span>
                        <span className="mt-0.5 block text-[var(--color-text)]">
                          {activeDates.gregorian}
                        </span>
                      </p>
                      <p>
                        <span className="font-semibold uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
                          شمسی
                        </span>
                        <span dir="rtl" className="mt-0.5 block text-[var(--color-text)]">
                          {activeDates.jalali}
                        </span>
                      </p>
                    </div>
                    <p
                      className="truncate text-[10px] text-[var(--color-text-subtle)]"
                      title={activeDates.detail}
                    >
                      {activeDates.detail}
                    </p>
                  </div>
                </div>
              </div>

              <div className="shrink-0 border-b border-[var(--color-border)] px-2 py-1.5 text-xs text-[var(--color-text-muted)]">
                Files in commit
              </div>
              <ul className="forge-scroll max-h-40 shrink-0 overflow-auto border-b border-[var(--color-border)] lg:max-h-48">
                {(commitFiles ?? []).map((file) => (
                  <li key={file.path}>
                    <button
                      type="button"
                      className={`flex w-full gap-2 px-2 py-1 text-start text-[12px] ${
                        selectedPath === file.path
                          ? "bg-[var(--color-selection)] text-[var(--color-text)]"
                          : "hover:bg-[var(--color-bg-subtle)]"
                      }`}
                      onClick={() => onSelectPath(file.path)}
                    >
                      <span className="text-[var(--color-text-subtle)]">{file.status}</span>
                      <span className="min-w-0 truncate">{file.path}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="min-h-0 flex-1">
                <DiffViewer diff={diff} isLoading={diffLoading} error={null} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                title="Select a commit"
                description="Pick a commit to inspect changed files and diffs."
              />
            </div>
          ),
        },
      ]}
    />
  );
}