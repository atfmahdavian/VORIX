import { useState } from "react";
import type { FileDiff, GitIdentity } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import {
  GitProfileCard,
  GithubPersonCard,
  ResolvedGitAvatar,
} from "@/components/repository/GitProfileCard";
import { useGithubProfileQuery } from "@/hooks/queries";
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
  unpushedHashes?: Set<string>;
  onPushUnpushed?: () => void;
  onCherryPick?: (hash: string) => void;
  onRevert?: (hash: string) => void;
  onReset?: (hash: string, mode: "soft" | "mixed" | "hard") => void;
  onSquash?: (count: number, message: string) => void;
  unpushedCount?: number;
  selectedCommit: string | null;
  onSelectCommit: (hash: string) => void;
  selectedPath: string | null;
  onSelectPath: (path: string) => void;
  commitFiles: { path: string; status: string }[] | undefined;
  commitFilesLoading?: boolean;
  diff: FileDiff | undefined;
  diffLoading: boolean;
  diffError?: string | null;
  repositoryId?: string | null;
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
  unpushedHashes,
  onPushUnpushed,
  onCherryPick,
  onRevert,
  onReset,
  onSquash,
  unpushedCount = 0,
  selectedCommit,
  onSelectCommit,
  selectedPath,
  onSelectPath,
  commitFiles,
  commitFilesLoading = false,
  diff,
  diffLoading,
  diffError = null,
  repositoryId = null,
  onLoadMore,
  hasMore,
  loadingMore = false,
  identity = null,
  identityLoading = false,
}: HistoryModeProps) {
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [squashOpen, setSquashOpen] = useState(false);
  const [squashCount, setSquashCount] = useState(
    Math.min(2, Math.max(2, unpushedCount || 2)),
  );
  const [squashMessage, setSquashMessage] = useState("");
  const activeCommit =
    commits.find((commit) => commit.hash === selectedCommit) ?? null;
  const activeDates = activeCommit
    ? formatDualCalendarDate(activeCommit.authoredAt)
    : null;
  const isUnpushed = Boolean(
    selectedCommit && unpushedHashes?.has(selectedCommit),
  );
  const files = commitFiles ?? [];
  const shortHash = selectedCommit ? selectedCommit.slice(0, 7) : "";

  return (
    <>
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
                {unpushedHashes && unpushedHashes.size > 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)] px-2 py-1.5">
                    <p className="text-[11px] font-medium text-[var(--color-accent)]">
                      {unpushedHashes.size} unpushed
                    </p>
                    {onPushUnpushed ? (
                      <Button size="sm" onClick={onPushUnpushed}>
                        Push {unpushedHashes.size}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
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
                            <ResolvedGitAvatar
                              name={commit.authorName}
                              email={commit.authorEmail}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="min-w-0 truncate text-[13px] font-medium text-[var(--color-text)]">
                                  {commit.subject}
                                </p>
                                <span className="flex shrink-0 items-center gap-1">
                                  {unpushedHashes?.has(commit.hash) ? (
                                    <span className="rounded-full bg-[var(--color-accent-muted)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--color-accent)]">
                                      unpushed
                                    </span>
                                  ) : null}
                                  <span className="forge-mono text-[10px] text-[var(--color-text-subtle)]">
                                    {commit.shortHash}
                                  </span>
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
          children: selectedCommit ? (
            <>
              <div className="shrink-0 space-y-2 border-b border-[var(--color-border)] px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-[var(--color-text)]">
                      {activeCommit?.subject ?? `Commit ${shortHash}`}
                    </p>
                    {activeCommit?.body ? (
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                        {activeCommit.body}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 forge-mono text-[10px] text-[var(--color-accent)] hover:border-[var(--color-accent)]"
                    title="Copy full SHA"
                    onClick={() => {
                      void navigator.clipboard.writeText(selectedCommit);
                    }}
                  >
                    {(activeCommit?.shortHash ?? shortHash)} · copy
                  </button>
                </div>

                {activeCommit ? (
                  <div className="flex flex-wrap gap-1">
                    {onCherryPick ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onCherryPick(activeCommit.hash)}
                      >
                        Cherry-pick
                      </Button>
                    ) : null}
                    {onRevert ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onRevert(activeCommit.hash)}
                      >
                        Revert
                      </Button>
                    ) : null}
                    {onReset && isUnpushed ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setResetTarget(activeCommit.hash)}
                      >
                        Reset to…
                      </Button>
                    ) : null}
                    {onSquash && unpushedCount >= 2 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSquashCount(Math.min(unpushedCount, Math.max(2, unpushedCount)));
                          setSquashMessage(activeCommit.subject);
                          setSquashOpen(true);
                        }}
                      >
                        Squash unpushed
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {activeCommit && activeDates ? (
                  <CommitAuthorDetail
                    name={activeCommit.authorName}
                    email={activeCommit.authorEmail}
                    gregorian={activeDates.gregorian}
                    jalali={activeDates.jalali}
                    detail={activeDates.detail}
                  />
                ) : (
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Commit is outside the loaded history page — file changes still load below.
                  </p>
                )}
              </div>

              <div className="shrink-0 border-b border-[var(--color-border)] px-2 py-1.5 text-xs text-[var(--color-text-muted)]">
                Files in commit
                {files.length > 0 ? (
                  <span className="ms-1.5 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                    {files.length}
                  </span>
                ) : null}
              </div>
              {commitFilesLoading ? (
                <div className="flex max-h-40 shrink-0 items-center justify-center border-b border-[var(--color-border)] py-6">
                  <LoadingState label="Loading files…" />
                </div>
              ) : files.length === 0 ? (
                <div className="shrink-0 border-b border-[var(--color-border)] px-3 py-4 text-[12px] text-[var(--color-text-muted)]">
                  No file changes in this commit.
                </div>
              ) : (
                <ul className="forge-scroll max-h-40 shrink-0 overflow-auto border-b border-[var(--color-border)] lg:max-h-48">
                  {files.map((file) => (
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
              )}
              <div className="min-h-0 flex-1">
                <DiffViewer
                  diff={diff}
                  isLoading={diffLoading}
                  error={diffError}
                  repositoryId={repositoryId}
                  commitHash={selectedCommit}
                />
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
    <Dialog
      open={Boolean(resetTarget)}
      title="Reset to this commit?"
      description="Soft keeps changes staged. Mixed unstages them. Hard discards worktree changes."
      onClose={() => setResetTarget(null)}
      footer={
        <>
          <Button variant="secondary" onClick={() => setResetTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (resetTarget && onReset) onReset(resetTarget, "soft");
              setResetTarget(null);
            }}
          >
            Soft
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (resetTarget && onReset) onReset(resetTarget, "mixed");
              setResetTarget(null);
            }}
          >
            Mixed
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (resetTarget && onReset) onReset(resetTarget, "hard");
              setResetTarget(null);
            }}
          >
            Hard
          </Button>
        </>
      }
    >
      <p className="forge-mono text-xs text-[var(--color-text-muted)]">
        {resetTarget?.slice(0, 12)}
      </p>
    </Dialog>
    <Dialog
      open={squashOpen}
      title="Squash unpushed commits"
      description="Combines the newest local commits into one. Published history is never rewritten."
      onClose={() => setSquashOpen(false)}
      footer={
        <>
          <Button variant="secondary" onClick={() => setSquashOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!squashMessage.trim() || squashCount < 2}
            onClick={() => {
              if (onSquash && squashMessage.trim()) {
                onSquash(squashCount, squashMessage.trim());
                setSquashOpen(false);
              }
            }}
          >
            Squash
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <label className="block text-[11px] text-[var(--color-text-muted)]">
          Commits to squash (max {unpushedCount})
          <Input
            className="mt-1"
            type="number"
            min={2}
            max={Math.max(2, unpushedCount)}
            value={squashCount}
            onChange={(e) =>
              setSquashCount(
                Math.min(
                  unpushedCount,
                  Math.max(2, Number(e.target.value) || 2),
                ),
              )
            }
          />
        </label>
        <label className="block text-[11px] text-[var(--color-text-muted)]">
          New message
          <Input
            className="mt-1"
            value={squashMessage}
            onChange={(e) => setSquashMessage(e.target.value)}
          />
        </label>
      </div>
    </Dialog>
    </>
  );
}

function CommitAuthorDetail({
  name,
  email,
  gregorian,
  jalali,
  detail,
}: {
  name: string;
  email: string;
  gregorian: string;
  jalali: string;
  detail: string;
}) {
  const profileQuery = useGithubProfileQuery({ email, enabled: Boolean(email) });
  const profile = profileQuery.data;

  return (
    <div className="space-y-2">
      <GithubPersonCard
        profile={profile}
        fallbackName={name}
        fallbackEmail={email}
        compact
      />
      <div className="grid gap-1 px-0.5 text-[10px] leading-relaxed text-[var(--color-text-muted)] sm:grid-cols-2">
        <p>
          <span className="font-semibold uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
            Gregorian
          </span>
          <span className="mt-0.5 block text-[var(--color-text)]">{gregorian}</span>
        </p>
        <p>
          <span className="font-semibold uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
            شمسی
          </span>
          <span dir="rtl" className="mt-0.5 block text-[var(--color-text)]">
            {jalali}
          </span>
        </p>
      </div>
      <p className="truncate px-0.5 text-[10px] text-[var(--color-text-subtle)]" title={detail}>
        {detail}
      </p>
    </div>
  );
}