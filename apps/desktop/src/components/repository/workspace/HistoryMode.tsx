import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FileDiff, GitIdentity } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState, Tooltip, cn } from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { GitProfileCard, ResolvedGitAvatar } from "@/components/repository/GitProfileCard";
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
  const { t } = useTranslation();
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState<"soft" | "mixed" | "hard">("mixed");
  const [pendingAction, setPendingAction] = useState<{
    kind: "cherry-pick" | "revert";
    hash: string;
    subject: string;
  } | null>(null);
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
                  title={t("history.cometTitle")}
                />
                <GitProfileCard
                  identity={identity}
                  loading={identityLoading}
                  compact
                />
                <Input
                  placeholder={t("history.searchPlaceholder")}
                  value={search}
                  onChange={(e) => onSearch(e.target.value)}
                />
                {unpushedHashes && unpushedHashes.size > 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)] px-2 py-1.5">
                    <p className="text-micro font-medium text-[var(--color-accent)]">
                      {t("history.unpushed", { count: unpushedHashes.size })}
                    </p>
                    {onPushUnpushed ? (
                      <Button size="sm" onClick={onPushUnpushed}>
                        {t("history.pushCount", { count: unpushedHashes.size })}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {loading ? (
                <LoadingState className="p-4" label={t("history.loading")} />
              ) : error ? (
                <div className="p-3">
                  <EmptyState
                    compact
                    title={t("history.errorTitle")}
                    description={error}
                  />
                </div>
              ) : commits.length === 0 ? (
                <div className="p-3">
                  <EmptyState
                    compact
                    title={search.trim() ? t("history.noMatch") : t("history.noCommits")}
                    description={
                      search.trim() ? t("history.noMatchDesc") : t("history.noCommitsDesc")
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
                                <p className="min-w-0 truncate text-body-sm font-medium text-[var(--color-text)]">
                                  {commit.subject}
                                </p>
                                <span className="flex shrink-0 items-center gap-1">
                                  {unpushedHashes?.has(commit.hash) ? (
                                    <span className="rounded-full bg-[var(--color-accent-muted)] px-1.5 py-0.5 text-micro font-semibold text-[var(--color-accent)]">
                                      {t("history.unpushedBadge")}
                                    </span>
                                  ) : null}
                                  <span className="forge-mono text-micro text-[var(--color-text-subtle)]">
                                    {commit.shortHash}
                                  </span>
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-micro text-[var(--color-text-muted)]">
                                {commit.authorName}
                              </p>
                              <p
                                className="mt-0.5 truncate text-micro text-[var(--color-text-subtle)]"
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
                    {t("history.loadMore")}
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
              <div className="shrink-0 space-y-1.5 border-b border-[var(--color-border)] px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-body-sm font-semibold leading-snug text-[var(--color-text)]">
                      {activeCommit?.subject ?? t("history.commitHash", { hash: shortHash })}
                    </p>
                    {activeCommit?.body ? (
                      <Tooltip
                        content={activeCommit.body}
                        multiline
                        placement="bottom"
                        className="mt-1 w-full"
                      >
                        <p className="line-clamp-2 cursor-help text-start whitespace-pre-wrap text-micro leading-relaxed text-[var(--color-text-muted)]">
                          {activeCommit.body}
                        </p>
                      </Tooltip>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 forge-mono text-micro text-[var(--color-accent)] hover:border-[var(--color-accent)]"
                    title={t("history.copyShaTitle")}
                    aria-label={t("history.copyShaAria")}
                    onClick={() => {
                      void navigator.clipboard.writeText(selectedCommit);
                    }}
                  >
                    {(activeCommit?.shortHash ?? shortHash)} · {t("history.copySha")}
                  </button>
                </div>

                {activeCommit ? (
                  <div className="flex flex-wrap gap-1">
                    {onCherryPick ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        title={t("history.cherryPickTitle")}
                        onClick={() =>
                          setPendingAction({
                            kind: "cherry-pick",
                            hash: activeCommit.hash,
                            subject: activeCommit.subject,
                          })
                        }
                      >
                        {t("history.cherryPick")}
                      </Button>
                    ) : null}
                    {onRevert ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        title={t("history.revertTitle")}
                        onClick={() =>
                          setPendingAction({
                            kind: "revert",
                            hash: activeCommit.hash,
                            subject: activeCommit.subject,
                          })
                        }
                      >
                        {t("history.revert")}
                      </Button>
                    ) : null}
                    {onReset && isUnpushed ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        title={t("history.resetTitle")}
                        onClick={() => setResetTarget(activeCommit.hash)}
                      >
                        {t("history.reset")}
                      </Button>
                    ) : null}
                    {onSquash && unpushedCount >= 2 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        title={t("history.squashTitle")}
                        onClick={() => {
                          setSquashCount(Math.min(unpushedCount, Math.max(2, unpushedCount)));
                          setSquashMessage(activeCommit.subject);
                          setSquashOpen(true);
                        }}
                      >
                        {t("history.squash")}
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {activeCommit && activeDates ? (
                  <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-micro text-[var(--color-text-muted)]"
                    title={activeDates.detail}
                  >
                    <ResolvedGitAvatar
                      name={activeCommit.authorName}
                      email={activeCommit.authorEmail}
                      size="sm"
                    />
                    <span className="min-w-0 truncate text-micro font-medium text-[var(--color-text)]">
                      {activeCommit.authorName}
                    </span>
                    <span className="text-[var(--color-text-subtle)]">·</span>
                    <span className="truncate">{activeDates.gregorian}</span>
                    <span className="truncate text-[var(--color-text-subtle)]">·</span>
                    <span dir="rtl" className="truncate">{activeDates.jalali}</span>
                  </div>
                ) : (
                  <p className="text-micro text-[var(--color-text-muted)]">
                    {t("history.outsidePage")}
                  </p>
                )}
              </div>

              <div className="shrink-0 border-b border-[var(--color-border)] px-2 py-1.5 text-xs text-[var(--color-text-muted)]">
                {t("history.filesInCommit")}
                {files.length > 0 ? (
                  <span className="ms-1.5 forge-mono text-micro text-[var(--color-text-subtle)]">
                    {files.length}
                  </span>
                ) : null}
              </div>
              {commitFilesLoading ? (
                <div className="flex max-h-40 shrink-0 items-center justify-center border-b border-[var(--color-border)] py-6">
                  <LoadingState label={t("history.loadingFiles")} />
                </div>
              ) : files.length === 0 ? (
                <div className="shrink-0 border-b border-[var(--color-border)] px-3 py-4 text-caption text-[var(--color-text-muted)]">
                  {t("history.noFiles")}
                </div>
              ) : (
                <ul className="forge-scroll max-h-32 shrink-0 overflow-auto border-b border-[var(--color-border)] lg:max-h-40">
                  {files.map((file) => (
                    <li key={file.path}>
                      <button
                        type="button"
                        className={`flex w-full gap-2 px-2 py-1 text-start text-caption ${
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
                title={t("history.selectTitle")}
                description={t("history.selectDesc")}
              />
            </div>
          ),
        },
      ]}
    />
    <Dialog
      open={Boolean(pendingAction)}
      title={
        pendingAction?.kind === "revert"
          ? t("history.revertDialogTitle")
          : t("history.cherryDialogTitle")
      }
      description={
        pendingAction?.kind === "revert"
          ? t("history.revertDialogDesc")
          : t("history.cherryDialogDesc")
      }
      onClose={() => setPendingAction(null)}
      footer={
        <>
          <Button variant="secondary" onClick={() => setPendingAction(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={() => {
              if (!pendingAction) return;
              if (pendingAction.kind === "revert") onRevert?.(pendingAction.hash);
              else onCherryPick?.(pendingAction.hash);
              setPendingAction(null);
            }}
          >
            {pendingAction?.kind === "revert"
              ? t("history.revertConfirm")
              : t("history.cherryConfirm")}
          </Button>
        </>
      }
    >
      <div className="gm-glass-chip rounded-[var(--radius-md)] px-2.5 py-2">
        <p className="truncate text-xs font-medium text-[var(--color-text)]">
          {pendingAction?.subject}
        </p>
        <p className="mt-0.5 forge-mono text-micro text-[var(--color-text-subtle)]">
          {pendingAction?.hash.slice(0, 12)}
        </p>
      </div>
      <p className="mt-2.5 text-micro leading-relaxed text-[var(--color-text-muted)]">
        {pendingAction?.kind === "revert" ? t("history.revertHint") : t("history.cherryHint")}
      </p>
    </Dialog>

    <Dialog
      open={Boolean(resetTarget)}
      title={t("history.resetDialogTitle")}
      description={t("history.resetDialogDesc")}
      onClose={() => setResetTarget(null)}
      footer={
        <>
          <Button variant="secondary" onClick={() => setResetTarget(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant={resetMode === "hard" ? "danger" : "primary"}
            onClick={() => {
              if (resetTarget && onReset) onReset(resetTarget, resetMode);
              setResetTarget(null);
            }}
          >
            {resetMode === "hard" ? t("history.resetHardConfirm") : t("history.resetConfirm")}
          </Button>
        </>
      }
    >
      <p className="forge-mono text-xs text-[var(--color-text-muted)]">
        {resetTarget?.slice(0, 12)}
      </p>
      <div
        className="mt-2 space-y-1.5"
        role="radiogroup"
        aria-label={t("history.resetAria")}
      >
        {[
          {
            id: "soft" as const,
            label: "history.softLabel",
            hint: "history.softHint",
          },
          {
            id: "mixed" as const,
            label: "history.mixedLabel",
            hint: "history.mixedHint",
          },
          {
            id: "hard" as const,
            label: "history.hardLabel",
            hint: "history.hardHint",
          },
        ].map((option) => {
          const active = resetMode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={cn(
                "flex w-full items-start gap-2 rounded-[var(--radius-md)] border px-2.5 py-2 text-start transition-colors",
                active
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)]"
                  : "border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)]",
              )}
              onClick={() => setResetMode(option.id)}
            >
              <span
                className={cn(
                  "mt-1 size-3 shrink-0 rounded-full border",
                  active
                    ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
                    : "border-[var(--color-border-strong)]",
                )}
                aria-hidden
              />
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-xs font-semibold",
                    option.id === "hard"
                      ? "text-[var(--color-danger)]"
                      : "text-[var(--color-text)]",
                  )}
                >
                  {t(option.label)}
                </span>
                <span className="mt-0.5 block text-micro leading-relaxed text-[var(--color-text-muted)]">
                  {t(option.hint)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Dialog>
    <Dialog
      open={squashOpen}
      title={t("history.squashDialogTitle")}
      description={t("history.squashDialogDesc")}
      onClose={() => setSquashOpen(false)}
      footer={
        <>
          <Button variant="secondary" onClick={() => setSquashOpen(false)}>
            {t("common.cancel")}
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
            {t("history.squashConfirm")}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <label className="block text-micro text-[var(--color-text-muted)]">
          {t("history.squashCountLabel", { count: unpushedCount })}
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
        <label className="block text-micro text-[var(--color-text-muted)]">
          {t("history.squashMessageLabel")}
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

