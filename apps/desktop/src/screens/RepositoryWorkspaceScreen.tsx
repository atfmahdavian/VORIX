import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DiffQuery } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState } from "@gitmanager/ui";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import {
  RepositoryContextBar,
  type RepositoryWorkspaceMode,
} from "@/components/repository/RepositoryContextBar";
import { BranchesMode } from "@/components/repository/workspace/BranchesMode";
import { ChangesWorkspace } from "@/components/repository/workspace/ChangesWorkspace";
import { HistoryMode } from "@/components/repository/workspace/HistoryMode";
import { RemotesMode } from "@/components/repository/workspace/RemotesMode";
import {
  useCommitFilesQuery,
  useInvalidateRepositoryQueries,
  useRepositoriesQuery,
  useRepositoryBranchesQuery,
  useRepositoryDiffQuery,
  useRepositoryHistoryQuery,
  useRepositoryIdentityQuery,
  useRepositoryRemotesQuery,
  useRepositoryStatusQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { pullWithStash } from "@/lib/bulk-remote";
import { explainGitFailure, isLocalChangesBlockingPull } from "@/lib/git-error";
import { groupStatusEntries, validateCommitMessage } from "@/lib/repository-status";
import { InvokeError, isNativeBackendAvailable } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";

export function RepositoryWorkspaceScreen() {
  const repositoryId = useUiStore((s) => s.activeRepositoryId);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const mode = useUiStore((s) => s.repositoryMode) as RepositoryWorkspaceMode;
  const setRepositoryMode = useUiStore((s) => s.setRepositoryMode);

  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const repository = useMemo(
    () => repositoriesQuery.data?.find((repo) => repo.id === repositoryId) ?? null,
    [repositoriesQuery.data, repositoryId],
  );
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [diffKind, setDiffKind] = useState<"staged" | "unstaged">("unstaged");
  const [sideBySide, setSideBySide] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [amend, setAmend] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);
  const [extraCommits, setExtraCommits] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryCommits>>["commits"]
  >([]);
  const [historyNextCursor, setHistoryNextCursor] = useState<string | null>(null);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [stashPullPrompt, setStashPullPrompt] = useState<{
    remote: string | null;
    branch: string | null;
    detail: string;
  } | null>(null);
  const showFeedback = useFeedbackStore((s) => s.show);

  const statusQuery = useRepositoryStatusQuery(repositoryId);
  const branchesQuery = useRepositoryBranchesQuery(repositoryId);
  const remotesQuery = useRepositoryRemotesQuery(repositoryId);
  const identityQuery = useRepositoryIdentityQuery(repositoryId);
  const historyQuery = useRepositoryHistoryQuery(repositoryId, historySearch);
  const commitFilesQuery = useCommitFilesQuery(repositoryId, selectedCommit);

  const diffQueryArgs: DiffQuery | null = useMemo(() => {
    if (!repositoryId) return null;
    if (mode === "changes" && selectedPath) {
      return { kind: diffKind, path: selectedPath };
    }
    if (mode === "history" && selectedCommit && selectedPath) {
      return { kind: "commit", path: selectedPath, commitHash: selectedCommit };
    }
    return null;
  }, [repositoryId, mode, selectedPath, diffKind, selectedCommit]);

  const diffEnabled =
    mode === "changes"
      ? Boolean(selectedPath)
      : mode === "history" && Boolean(selectedCommit && selectedPath);

  const diffQuery = useRepositoryDiffQuery(repositoryId, diffQueryArgs, diffEnabled);
  const invalidateRepo = useInvalidateRepositoryQueries();

  const grouped = useMemo(
    () => groupStatusEntries(statusQuery.data?.entries ?? []),
    [statusQuery.data?.entries],
  );

  const currentBranch = statusQuery.data?.branch.head ?? null;

  const defaultRemote = remotesQuery.data?.[0]?.name ?? "origin";
  const commitValidation = validateCommitMessage(commitMessage);
  const stagedCount = grouped.staged.length;

  useEffect(() => {
    setExtraCommits([]);
    setHistoryNextCursor(historyQuery.data?.nextCursor ?? null);
  }, [historyQuery.dataUpdatedAt, historyQuery.data?.nextCursor, historySearch, repositoryId]);

  const failureDetails = (err: unknown, fallback: string) => {
    const raw =
      err instanceof InvokeError
        ? (err.appError.details ?? err.message)
        : err instanceof Error
          ? err.message
          : fallback;
    return explainGitFailure(raw);
  };

  const runMutation = async (fn: () => Promise<void>, successTitle: string) => {
    if (!repositoryId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      showFeedback("success", successTitle);
    } catch (err) {
      const details = failureDetails(err, "Operation failed.");
      setError(details);
      showFeedback("error", successTitle, details, () => {
        void runMutation(fn, successTitle);
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const runPull = async (remote: string | null, branch: string | null) => {
    if (!repositoryId || busyRef.current) return;
    if (!branch) {
      const details = "Check out a branch before pulling.";
      setError(details);
      showFeedback("error", "Pull failed", details);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await nativeApi.pullRepository(repositoryId, remote, branch);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      showFeedback("success", "Pulled");
    } catch (err) {
      const details = failureDetails(err, "Pull failed.");
      if (isLocalChangesBlockingPull(details)) {
        setStashPullPrompt({ remote, branch, detail: details });
        showFeedback("info", "Local changes block pull", "Stash them to continue.");
      } else {
        setError(details);
        showFeedback("error", "Pull failed", details, () => {
          void runPull(remote, branch);
        });
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const confirmStashAndPull = async () => {
    if (!repositoryId || !stashPullPrompt || busyRef.current) return;
    const { remote, branch } = stashPullPrompt;
    setStashPullPrompt(null);
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await pullWithStash(repositoryId, remote, branch);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      if (outcome.popConflict) {
        showFeedback(
          "info",
          "Pulled — stash has conflicts",
          outcome.popConflict,
        );
      } else {
        showFeedback("success", "Stashed, pulled, and restored changes");
      }
    } catch (err) {
      const details = failureDetails(err, "Stash & pull failed.");
      setError(details);
      showFeedback("error", "Stash & pull failed", details);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const runPush = (setUpstream: boolean) => {
    if (!currentBranch) {
      const details = "Check out a branch before pushing.";
      setError(details);
      showFeedback("error", "Push failed", details);
      return;
    }
    void runMutation(
      () =>
        nativeApi.pushRepository(
          repositoryId!,
          defaultRemote,
          currentBranch,
          setUpstream,
        ),
      setUpstream ? "Branch published" : "Pushed",
    );
  };

  const refresh = async () => {
    if (!repositoryId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await nativeApi.refreshRepositoryMetadata(repositoryId);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      showFeedback("success", "Repository refreshed");
    } catch (err) {
      const details = failureDetails(err, "Refresh failed.");
      setError(details);
      showFeedback("error", "Refresh failed", details, () => {
        void refresh();
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (!repositoryId) {
    return (
      <RepositoryEmptyState
        title="No repository selected"
        description="Choose a repository from the dashboard or sidebar to open the workspace."
        action={
          <Button variant="secondary" onClick={() => setView("dashboard")}>
            Back to dashboard
          </Button>
        }
      />
    );
  }

  if (!isNativeBackendAvailable()) {
    return (
      <RepositoryEmptyState
        title="Backend required"
        description="Open the desktop app (`pnpm dev`) or the web runtime (`pnpm web`) to work with real repositories."
        action={
          <Button variant="secondary" onClick={() => setView("dashboard")}>
            Back to dashboard
          </Button>
        }
      />
    );
  }

  const handleSelectFile = (
    path: string,
    bucket: "staged" | "unstaged" | "untracked" | "conflicted",
  ) => {
    setSelectedPath(path);
    if (bucket === "staged") setDiffKind("staged");
    else if (bucket === "unstaged" || bucket === "untracked") setDiffKind("unstaged");
    else setDiffKind("unstaged");
  };

  const diffError =
    diffQuery.error instanceof Error ? diffQuery.error.message : null;

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      data-testid="repository-workspace"
    >
      <CartoonSpiderCorners uid="repo" density="single" />
      <RepositoryContextBar
        name={repository?.name ?? repositoryId}
        path={repository?.path ?? null}
        branch={statusQuery.data?.branch}
        branches={branchesQuery.data ?? []}
        busy={busy}
        error={error}
        mode={mode}
        onModeChange={(next) => {
          setRepositoryMode(next);
          if (next !== "history") setSelectedCommit(null);
        }}
        onRefresh={() => void refresh()}
        onCheckout={(name) =>
          void runMutation(
            () => nativeApi.checkoutRepositoryBranch(repositoryId, name),
            "Branch checked out",
          )
        }
        onFetch={() =>
          void runMutation(
            () => nativeApi.fetchRepository(repositoryId, null),
            "Fetched",
          )
        }
        onPull={() => void runPull(null, currentBranch)}
        onPush={() => runPush(false)}
        onPublish={() => runPush(true)}
      />

      {mode === "changes" ? (
        <ChangesWorkspace
          loading={statusQuery.isLoading}
          grouped={grouped}
          selectedPath={selectedPath}
          onSelectPath={handleSelectFile}
          diffKind={diffKind}
          onDiffKindChange={setDiffKind}
          sideBySide={sideBySide}
          onSideBySideChange={setSideBySide}
          diff={diffQuery.data}
          diffLoading={diffQuery.isLoading}
          diffError={diffError}
          commitMessage={commitMessage}
          amend={amend}
          onCommitMessage={setCommitMessage}
          onAmend={setAmend}
          stagedCount={stagedCount}
          commitDisabled={
            !commitValidation.valid || busy || (stagedCount === 0 && !amend)
          }
          commitHint={commitValidation.error}
          onCommit={() =>
            void runMutation(async () => {
              await nativeApi.commitRepository(
                repositoryId,
                commitMessage.trim(),
                amend,
              );
              setCommitMessage("");
              setAmend(false);
            }, "Committed")
          }
          onStage={(paths) =>
            void runMutation(
              () => nativeApi.stageRepositoryPaths(repositoryId, paths),
              "Staged",
            )
          }
          onStageAll={() =>
            void runMutation(
              () => nativeApi.stageAllRepositoryPaths(repositoryId),
              "Staged all changes",
            )
          }
          onUnstage={(paths) =>
            void runMutation(
              () => nativeApi.unstageRepositoryPaths(repositoryId, paths),
              "Unstaged",
            )
          }
          onUnstageAll={() =>
            void runMutation(
              () => nativeApi.unstageAllRepositoryPaths(repositoryId),
              "Unstaged all changes",
            )
          }
          onDiscardAllUnstaged={() =>
            void runMutation(
              () => nativeApi.discardAllUnstagedChanges(repositoryId),
              "Discarded unstaged changes",
            )
          }
          onDiscardPaths={(paths) =>
            void runMutation(
              () => nativeApi.discardRepositoryPaths(repositoryId, paths),
              "Discarded changes",
            )
          }
          busy={busy}
        />
      ) : null}

      {mode === "history" ? (
        <HistoryMode
          search={historySearch}
          onSearch={(value) => {
            setHistorySearch(value);
            setExtraCommits([]);
          }}
          loading={historyQuery.isPending}
          error={
            historyQuery.isError
              ? failureDetails(historyQuery.error, "Could not load commit history.")
              : null
          }
          commits={[...(historyQuery.data?.commits ?? []), ...extraCommits]}
          selectedCommit={selectedCommit}
          onSelectCommit={(hash) => {
            setSelectedCommit(hash);
            setSelectedPath(null);
          }}
          selectedPath={selectedPath}
          onSelectPath={setSelectedPath}
          commitFiles={commitFilesQuery.data}
          diff={diffQuery.data}
          diffLoading={diffQuery.isLoading}
          onLoadMore={async () => {
            if (!repositoryId || !historyNextCursor || historyLoadingMore) return;
            setHistoryLoadingMore(true);
            try {
              const page = await nativeApi.listRepositoryCommits(repositoryId, {
                limit: 50,
                cursor: historyNextCursor,
                search: historySearch.trim() || null,
              });
              setExtraCommits((prev) => [...prev, ...page.commits]);
              setHistoryNextCursor(page.nextCursor ?? null);
            } catch (err) {
              const details = failureDetails(err, "Could not load more commits.");
              setError(details);
              showFeedback("error", "History failed", details);
            } finally {
              setHistoryLoadingMore(false);
            }
          }}
          hasMore={Boolean(historyNextCursor)}
          loadingMore={historyLoadingMore}
          identity={identityQuery.data ?? null}
          identityLoading={identityQuery.isLoading}
        />
      ) : null}

      {mode === "branches" ? (
        <BranchesMode
          loading={branchesQuery.isLoading}
          branches={branchesQuery.data ?? []}
          currentBranch={statusQuery.data?.branch.head}
          onCheckout={(name) =>
            void runMutation(
              () => nativeApi.checkoutRepositoryBranch(repositoryId, name),
              "Branch checked out",
            )
          }
          onCreate={(name, checkout) =>
            void runMutation(
              () => nativeApi.createRepositoryBranch(repositoryId, name, checkout),
              "Branch created",
            )
          }
          onRename={(oldName, newName) =>
            void runMutation(
              () => nativeApi.renameRepositoryBranch(repositoryId, oldName, newName),
              "Branch renamed",
            )
          }
          onDelete={(name) =>
            void runMutation(
              () => nativeApi.deleteRepositoryBranch(repositoryId, name),
              "Branch deleted",
            )
          }
        />
      ) : null}

      {mode === "remotes" ? (
        <RemotesMode
          loading={remotesQuery.isLoading}
          remotes={remotesQuery.data ?? []}
          currentBranch={currentBranch ?? ""}
          onPublish={(remote, branch) =>
            void runMutation(
              () =>
                nativeApi.pushRepository(repositoryId, remote, branch, true),
              "Branch published",
            )
          }
          onAdd={(name, url) =>
            void runMutation(
              () => nativeApi.addRepositoryRemote(repositoryId, name, url),
              "Remote added",
            )
          }
          onSetUrl={(name, url) =>
            void runMutation(
              () => nativeApi.setRepositoryRemoteUrl(repositoryId, name, url),
              "Remote URL updated",
            )
          }
          onRemove={(name) =>
            void runMutation(
              () => nativeApi.removeRepositoryRemote(repositoryId, name),
              "Remote removed",
            )
          }
          onFetch={(remote) =>
            void runMutation(
              () => nativeApi.fetchRepository(repositoryId, remote),
              "Fetched",
            )
          }
          onPull={(remote, branch) => void runPull(remote, branch)}
          onPush={(remote, branch) => {
            if (!branch) {
              const details = "Check out a branch before pushing.";
              setError(details);
              showFeedback("error", "Push failed", details);
              return;
            }
            void runMutation(
              () => nativeApi.pushRepository(repositoryId, remote, branch, false),
              "Pushed",
            );
          }}
        />
      ) : null}

      <Dialog
        open={stashPullPrompt !== null}
        title="Stash local changes and pull?"
        description={
          stashPullPrompt
            ? "Local changes would be overwritten by pull. VORIX can stash them, pull, then re-apply the stash — same idea as GitHub Desktop."
            : undefined
        }
        onClose={() => {
          if (!busy) setStashPullPrompt(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setStashPullPrompt(null)}
            >
              Not now
            </Button>
            <Button loading={busy} onClick={() => void confirmStashAndPull()}>
              Stash & pull
            </Button>
          </>
        }
      />
    </div>
  );
}

function RepositoryEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="flex min-h-full items-center justify-center px-6 py-12"
      data-testid="repository-workspace"
    >
      <EmptyState title={title} description={description} action={action} />
    </div>
  );
}