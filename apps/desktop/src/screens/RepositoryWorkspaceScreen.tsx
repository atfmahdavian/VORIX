import { useMemo, useState, type ReactNode } from "react";
import type { DiffQuery } from "@gitmanager/shared-types";
import { Button, EmptyState } from "@gitmanager/ui";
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
  useRepositoryRemotesQuery,
  useRepositoryStatusQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { groupStatusEntries, validateCommitMessage } from "@/lib/repository-status";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusQuery = useRepositoryStatusQuery(repositoryId);
  const branchesQuery = useRepositoryBranchesQuery(repositoryId);
  const remotesQuery = useRepositoryRemotesQuery(repositoryId);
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

  const currentBranch =
    statusQuery.data?.branch.head ??
    (statusQuery.data?.branch.detached ? null : "main");

  const defaultRemote = remotesQuery.data?.[0]?.name ?? "origin";
  const commitValidation = validateCommitMessage(commitMessage);

  const runMutation = async (fn: () => Promise<void>) => {
    if (!repositoryId) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Operation failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    if (!repositoryId) return;
    setBusy(true);
    setError(null);
    try {
      await nativeApi.refreshRepositoryMetadata(repositoryId);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Refresh failed.",
      );
    } finally {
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

  if (!isTauriAvailable()) {
    return (
      <RepositoryEmptyState
        title="Desktop runtime required"
        description="Repository operations run through Tauri commands. Open the Forge desktop app to work with a real repository."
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
      className="flex h-full min-h-0 flex-col"
      data-testid="repository-workspace"
    >
      <RepositoryContextBar
        name={repository?.name ?? repositoryId}
        path={repository?.path ?? null}
        branch={statusQuery.data?.branch}
        busy={busy}
        error={error}
        mode={mode}
        onModeChange={(next) => {
          setRepositoryMode(next);
          if (next !== "history") setSelectedCommit(null);
        }}
        onRefresh={() => void refresh()}
        onFetch={() =>
          void runMutation(() => nativeApi.fetchRepository(repositoryId, null))
        }
        onPull={() =>
          void runMutation(() =>
            nativeApi.pullRepository(repositoryId, null, currentBranch),
          )
        }
        onPush={() =>
          void runMutation(() =>
            nativeApi.pushRepository(
              repositoryId,
              defaultRemote,
              currentBranch ?? "main",
            ),
          )
        }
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
          commitDisabled={!commitValidation.valid || busy}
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
            })
          }
          onStage={(paths) =>
            void runMutation(() =>
              nativeApi.stageRepositoryPaths(repositoryId, paths),
            )
          }
          onStageAll={() =>
            void runMutation(() =>
              nativeApi.stageAllRepositoryPaths(repositoryId),
            )
          }
          onUnstage={(paths) =>
            void runMutation(() =>
              nativeApi.unstageRepositoryPaths(repositoryId, paths),
            )
          }
          onUnstageAll={() =>
            void runMutation(() =>
              nativeApi.unstageAllRepositoryPaths(repositoryId),
            )
          }
          onDiscardAllUnstaged={() =>
            void runMutation(() =>
              nativeApi.discardAllUnstagedChanges(repositoryId),
            )
          }
          onDiscardPaths={(paths) =>
            void runMutation(() =>
              nativeApi.discardRepositoryPaths(repositoryId, paths),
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
          loading={historyQuery.isLoading}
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
            if (!historyQuery.data?.nextCursor) return;
            const page = await nativeApi.listRepositoryCommits(repositoryId, {
              limit: 50,
              cursor: historyQuery.data.nextCursor,
              search: historySearch.trim() || null,
            });
            setExtraCommits((prev) => [...prev, ...page.commits]);
          }}
          hasMore={Boolean(historyQuery.data?.nextCursor)}
        />
      ) : null}

      {mode === "branches" ? (
        <BranchesMode
          loading={branchesQuery.isLoading}
          branches={branchesQuery.data ?? []}
          currentBranch={statusQuery.data?.branch.head}
          onCheckout={(name) =>
            void runMutation(() =>
              nativeApi.checkoutRepositoryBranch(repositoryId, name),
            )
          }
          onCreate={(name, checkout) =>
            void runMutation(() =>
              nativeApi.createRepositoryBranch(repositoryId, name, checkout),
            )
          }
          onRename={(oldName, newName) =>
            void runMutation(() =>
              nativeApi.renameRepositoryBranch(repositoryId, oldName, newName),
            )
          }
          onDelete={(name) =>
            void runMutation(() =>
              nativeApi.deleteRepositoryBranch(repositoryId, name),
            )
          }
        />
      ) : null}

      {mode === "remotes" ? (
        <RemotesMode
          loading={remotesQuery.isLoading}
          remotes={remotesQuery.data ?? []}
          currentBranch={currentBranch ?? "main"}
          onAdd={(name, url) =>
            void runMutation(() =>
              nativeApi.addRepositoryRemote(repositoryId, name, url),
            )
          }
          onSetUrl={(name, url) =>
            void runMutation(() =>
              nativeApi.setRepositoryRemoteUrl(repositoryId, name, url),
            )
          }
          onRemove={(name) =>
            void runMutation(() =>
              nativeApi.removeRepositoryRemote(repositoryId, name),
            )
          }
          onFetch={(remote) =>
            void runMutation(() =>
              nativeApi.fetchRepository(repositoryId, remote),
            )
          }
          onPull={(remote, branch) =>
            void runMutation(() =>
              nativeApi.pullRepository(repositoryId, remote, branch),
            )
          }
          onPush={(remote, branch) =>
            void runMutation(() =>
              nativeApi.pushRepository(repositoryId, remote, branch),
            )
          }
        />
      ) : null}
    </div>
  );
}

function isTauriAvailable() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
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