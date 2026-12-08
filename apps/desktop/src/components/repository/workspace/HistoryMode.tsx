import type { FileDiff, GitIdentity } from "@gitmanager/shared-types";
import { Button, EmptyState, Input, LoadingState } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { HelixMotionArt } from "@/components/art/HelixMotionArt";
import {
  GitProfileAvatar,
  GitProfileCard,
} from "@/components/repository/GitProfileCard";
import { nativeApi } from "@/services/native";

type CommitRow = Awaited<
  ReturnType<typeof nativeApi.listRepositoryCommits>
>["commits"][number];

export interface HistoryModeProps {
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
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

function formatCommitDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function HistoryMode({
  search,
  onSearch,
  loading,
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
  return (
    <section className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <div className="forge-pane flex min-h-48 flex-col overflow-hidden lg:min-h-0">
        <div className="relative shrink-0 space-y-2 overflow-hidden border-b border-[var(--color-border)] p-2">
          <HelixMotionArt
            variant="comet"
            className="pointer-events-none absolute -right-2 top-0 h-12 w-36 opacity-45"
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
              return (
                <li key={commit.hash}>
                  <button
                    type="button"
                    className={`w-full border-b border-[var(--color-border)] px-3 py-2 text-left transition-colors ${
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
                          <span className="text-[var(--color-text-subtle)]"> · </span>
                          {formatCommitDate(commit.authoredAt)}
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
      </div>

      <div className="forge-pane flex min-h-64 flex-col overflow-hidden border-r-0 lg:min-h-0">
        {selectedCommit ? (
          <>
            <div className="shrink-0 border-b border-[var(--color-border)] px-2 py-1.5 text-xs text-[var(--color-text-muted)]">
              Files in commit
            </div>
            <ul className="forge-scroll max-h-40 shrink-0 overflow-auto border-b border-[var(--color-border)] lg:max-h-48">
              {(commitFiles ?? []).map((file) => (
                <li key={file.path}>
                  <button
                    type="button"
                    className={`flex w-full gap-2 px-2 py-1 text-left text-[12px] ${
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
        )}
      </div>
    </section>
  );
}