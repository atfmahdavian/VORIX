import { useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  BranchStatus,
  DiffQuery,
  GitBranch,
  GitIdentity,
  GitRemote,
} from "@gitmanager/shared-types";
import {
  Button,
  Dialog,
  EmptyState,
  Input,
  LoadingState,
  Table,
  Tabs,
} from "@gitmanager/ui";
import { DiffViewer } from "@/components/repository/DiffViewer";
import { FileChangeList } from "@/components/repository/FileChangeList";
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
import { InvokeError } from "@/lib/invoke";
import {
  groupStatusEntries,
  isWorkingTreeClean,
  validateCommitMessage,
} from "@/lib/repository-status";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

type WorkspaceTab =
  | "overview"
  | "changes"
  | "diff"
  | "history"
  | "branches"
  | "remotes";

const TAB_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "changes", label: "Changes" },
  { id: "diff", label: "Diff" },
  { id: "history", label: "History" },
  { id: "branches", label: "Branches" },
  { id: "remotes", label: "Remotes" },
];

export function RepositoryWorkspaceScreen() {
  const repositoryId = useUiStore((s) => s.activeRepositoryId);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setView = useUiStore((s) => s.setView);

  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const repository = useMemo(
    () => repositoriesQuery.data?.find((repo) => repo.id === repositoryId) ?? null,
    [repositoriesQuery.data, repositoryId],
  );

  const [tab, setTab] = useState<WorkspaceTab>("overview");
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
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusQuery = useRepositoryStatusQuery(repositoryId);
  const identityQuery = useRepositoryIdentityQuery(repositoryId);
  const branchesQuery = useRepositoryBranchesQuery(repositoryId);
  const remotesQuery = useRepositoryRemotesQuery(repositoryId);
  const historyQuery = useRepositoryHistoryQuery(repositoryId, historySearch);
  const commitFilesQuery = useCommitFilesQuery(repositoryId, selectedCommit);

  const diffQueryArgs: DiffQuery | null =
    repositoryId && selectedPath
      ? { kind: diffKind, path: selectedPath }
      : repositoryId && selectedCommit && tab === "history"
        ? { kind: "commit", path: selectedPath, commitHash: selectedCommit }
        : null;

  const diffQuery = useRepositoryDiffQuery(
    repositoryId,
    diffQueryArgs,
    tab === "diff" || (tab === "history" && Boolean(selectedCommit && selectedPath)),
  );

  const invalidateRepo = useInvalidateRepositoryQueries();

  const grouped = useMemo(
    () => groupStatusEntries(statusQuery.data?.entries ?? []),
    [statusQuery.data?.entries],
  );

  const branchLabel =
    statusQuery.data?.branch.head ??
    (statusQuery.data?.branch.detached ? "(detached)" : "—");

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

  const runMutation = async (fn: () => Promise<void>) => {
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

  const commitValidation = validateCommitMessage(commitMessage);

  return (
    <div
      className="mx-auto flex h-full max-w-6xl flex-col gap-6 px-8 py-8"
      data-testid="repository-workspace"
    >
      <header className="animate-in-slide">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-subtle)]">
          Repository
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-semibold tracking-tight">
              {repository?.name ?? repositoryId}
            </h1>
            <p className="mt-1 font-mono text-xs text-[var(--color-text-subtle)]">
              {repository?.path ?? "Loading path…"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setView("dashboard")}>
              Dashboard
            </Button>
            <Button variant="secondary" onClick={() => void refresh()} loading={busy}>
              Refresh
            </Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Tabs items={TAB_ITEMS} value={tab} onChange={(id) => setTab(id as WorkspaceTab)} />
          <span className="font-mono text-xs text-[var(--color-text-subtle)]">
            {branchLabel}
            {statusQuery.data
              ? ` · ${statusQuery.data.branch.ahead}↑ ${statusQuery.data.branch.behind}↓`
              : ""}
          </span>
        </div>
        {error ? (
          <p className="mt-3 text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </header>

      {tab === "overview" && repositoryId ? (
        <OverviewPanel
          loading={statusQuery.isLoading}
          branch={statusQuery.data?.branch}
          clean={statusQuery.data ? isWorkingTreeClean(statusQuery.data) : null}
          identity={identityQuery.data}
          repositoryId={repositoryId}
          onIdentitySaved={() => void identityQuery.refetch()}
        />
      ) : null}

      {tab === "changes" ? (
        <ChangesPanel
          loading={statusQuery.isLoading}
          grouped={grouped}
          selectedPath={selectedPath}
          onSelectPath={(path) => {
            setSelectedPath(path);
            setTab("diff");
          }}
          commitMessage={commitMessage}
          amend={amend}
          onCommitMessage={setCommitMessage}
          onAmend={setAmend}
          commitDisabled={!commitValidation.valid || busy}
          commitHint={commitValidation.error}
          onCommit={() =>
            void runMutation(async () => {
              await nativeApi.commitRepository(repositoryId, commitMessage.trim(), amend);
              setCommitMessage("");
              setAmend(false);
            })
          }
          onStage={(paths) =>
            void runMutation(() => nativeApi.stageRepositoryPaths(repositoryId, paths))
          }
          onStageAll={() =>
            void runMutation(() => nativeApi.stageAllRepositoryPaths(repositoryId))
          }
          onUnstage={(paths) =>
            void runMutation(() => nativeApi.unstageRepositoryPaths(repositoryId, paths))
          }
          onUnstageAll={() =>
            void runMutation(() => nativeApi.unstageAllRepositoryPaths(repositoryId))
          }
          onDiscard={(paths) =>
            void runMutation(() => nativeApi.discardRepositoryPaths(repositoryId, paths))
          }
          onRequestDiscardAll={() => setConfirmDiscardAll(true)}
          busy={busy}
        />
      ) : null}

      {tab === "diff" ? (
        <section className="space-y-4 animate-in-fade">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              items={[
                { id: "unstaged", label: "Unstaged" },
                { id: "staged", label: "Staged" },
              ]}
              value={diffKind}
              onChange={(id) => setDiffKind(id as "staged" | "unstaged")}
            />
            <Button
              size="sm"
              variant={sideBySide ? "secondary" : "ghost"}
              onClick={() => setSideBySide((value) => !value)}
            >
              Side by side
            </Button>
          </div>
          <DiffViewer
            diff={diffQuery.data}
            isLoading={diffQuery.isLoading}
            error={diffQuery.error instanceof Error ? diffQuery.error.message : null}
            sideBySide={sideBySide}
          />
        </section>
      ) : null}

      {tab === "history" ? (
        <HistoryPanel
          search={historySearch}
          onSearch={setHistorySearch}
          loading={historyQuery.isLoading}
          commits={[
            ...(historyQuery.data?.commits ?? []),
            ...extraCommits,
          ]}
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
            if (!repositoryId || !historyQuery.data?.nextCursor) return;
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

      {tab === "branches" ? (
        <BranchesPanel
          loading={branchesQuery.isLoading}
          branches={branchesQuery.data ?? []}
          currentBranch={statusQuery.data?.branch.head}
          onCheckout={(name) =>
            void runMutation(() => nativeApi.checkoutRepositoryBranch(repositoryId, name))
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
            void runMutation(() => nativeApi.deleteRepositoryBranch(repositoryId, name))
          }
        />
      ) : null}

      {tab === "remotes" ? (
        <RemotesPanel
          loading={remotesQuery.isLoading}
          remotes={remotesQuery.data ?? []}
          currentBranch={statusQuery.data?.branch.head ?? "main"}
          onAdd={(name, url) =>
            void runMutation(() => nativeApi.addRepositoryRemote(repositoryId, name, url))
          }
          onSetUrl={(name, url) =>
            void runMutation(() => nativeApi.setRepositoryRemoteUrl(repositoryId, name, url))
          }
          onRemove={(name) =>
            void runMutation(() => nativeApi.removeRepositoryRemote(repositoryId, name))
          }
          onFetch={(remote) =>
            void runMutation(() => nativeApi.fetchRepository(repositoryId, remote))
          }
          onPull={(remote, branch) =>
            void runMutation(() => nativeApi.pullRepository(repositoryId, remote, branch))
          }
          onPush={(remote, branch) =>
            void runMutation(() => nativeApi.pushRepository(repositoryId, remote, branch))
          }
        />
      ) : null}

      <Dialog
        open={confirmDiscardAll}
        title="Discard all unstaged changes?"
        description="This restores tracked files to HEAD. Untracked files are not removed."
        onClose={() => setConfirmDiscardAll(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDiscardAll(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmDiscardAll(false);
                void runMutation(() =>
                  nativeApi.discardAllUnstagedChanges(repositoryId),
                );
              }}
            >
              Discard all unstaged
            </Button>
          </>
        }
      />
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
      className="mx-auto flex min-h-full max-w-2xl items-center px-8 py-12"
      data-testid="repository-workspace"
    >
      <EmptyState title={title} description={description} action={action} />
    </div>
  );
}

function OverviewPanel({
  loading,
  branch,
  clean,
  identity,
  repositoryId,
  onIdentitySaved,
}: {
  loading: boolean;
  branch: BranchStatus | undefined;
  clean: boolean | null;
  identity: GitIdentity | undefined;
  repositoryId: string;
  onIdentitySaved: () => void;
}) {
  const [name, setName] = useState(identity?.name ?? "");
  const [email, setEmail] = useState(identity?.email ?? "");
  const [writeGlobal, setWriteGlobal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  useEffect(() => {
    setName(identity?.name ?? "");
    setEmail(identity?.email ?? "");
  }, [identity?.name, identity?.email]);

  if (loading) return <LoadingState label="Loading status…" />;
  return (
    <section className="grid gap-4 md:grid-cols-2 animate-in-fade">
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
        <h2 className="text-sm font-semibold">Branch</h2>
        <p className="mt-2 font-mono text-sm">
          {branch?.detached ? "(detached)" : (branch?.head ?? "—")}
        </p>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Upstream: {branch?.upstream ?? "none"} · {branch?.ahead ?? 0} ahead ·{" "}
          {branch?.behind ?? 0} behind
        </p>
        <p className="mt-3 text-sm">
          Working tree:{" "}
          <span className={clean ? "text-[var(--color-success)]" : "text-[var(--color-warning)]"}>
            {clean === null ? "—" : clean ? "Clean" : "Dirty"}
          </span>
        </p>
      </div>
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
        <h2 className="text-sm font-semibold">Commit identity</h2>
        {identity ? (
          <div className="mt-3 space-y-3">
            <p className="text-xs text-[var(--color-text-subtle)]">
              Effective scope: {identity.scope}. Saving without “global” writes
              repository-local config only.
            </p>
            <Input
              label="user.name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              label="user.email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <label className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
              <input
                type="checkbox"
                checked={writeGlobal}
                onChange={(event) => setWriteGlobal(event.target.checked)}
              />
              Also write global Git config (explicit)
            </label>
            {identityError ? (
              <p className="text-sm text-[var(--color-danger)]" role="alert">
                {identityError}
              </p>
            ) : null}
            <Button
              size="sm"
              loading={saving}
              onClick={() => {
                void (async () => {
                  setSaving(true);
                  setIdentityError(null);
                  try {
                    await nativeApi.setRepositoryIdentity(repositoryId, {
                      name: name.trim() || null,
                      email: email.trim() || null,
                      global: writeGlobal,
                    });
                    onIdentitySaved();
                  } catch (err) {
                    setIdentityError(
                      err instanceof InvokeError
                        ? (err.appError.details ?? err.message)
                        : "Failed to save identity.",
                    );
                  } finally {
                    setSaving(false);
                  }
                })();
              }}
            >
              Save identity
            </Button>
          </div>
        ) : (
          <LoadingState className="mt-3" label="Loading identity…" />
        )}
      </div>
    </section>
  );
}

function ChangesPanel(props: {
  loading: boolean;
  grouped: ReturnType<typeof groupStatusEntries>;
  selectedPath: string | null;
  onSelectPath: (path: string) => void;
  commitMessage: string;
  amend: boolean;
  onCommitMessage: (value: string) => void;
  onAmend: (value: boolean) => void;
  commitDisabled: boolean;
  commitHint?: string;
  onCommit: () => void;
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onDiscard: (paths: string[]) => void;
  onRequestDiscardAll: () => void;
  busy: boolean;
}) {
  if (props.loading) return <LoadingState label="Loading changes…" />;
  return (
    <section className="grid gap-4 lg:grid-cols-2 animate-in-fade">
      <div className="space-y-4">
        <FileChangeList
          title="Staged"
          entries={props.grouped.staged}
          selectedPath={props.selectedPath}
          onSelect={props.onSelectPath}
          actions={[
            { label: "Unstage", onClick: props.onUnstage },
            { label: "Unstage all", onClick: () => props.onUnstageAll() },
          ]}
        />
        <FileChangeList
          title="Unstaged"
          entries={props.grouped.unstaged}
          selectedPath={props.selectedPath}
          onSelect={props.onSelectPath}
          actions={[
            { label: "Stage", onClick: props.onStage },
            { label: "Stage all", onClick: () => props.onStageAll() },
            { label: "Discard", variant: "danger", onClick: props.onDiscard },
            {
              label: "Discard all unstaged",
              variant: "danger",
              onClick: () => props.onRequestDiscardAll(),
            },
          ]}
        />
        <FileChangeList
          title="Untracked"
          entries={props.grouped.untracked}
          selectedPath={props.selectedPath}
          onSelect={props.onSelectPath}
          actions={[{ label: "Stage", onClick: props.onStage }]}
        />
        <FileChangeList
          title="Conflicted"
          entries={props.grouped.conflicted}
          selectedPath={props.selectedPath}
          onSelect={props.onSelectPath}
          emptyLabel="No merge conflicts"
        />
      </div>
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
        <h2 className="text-sm font-semibold">Commit</h2>
        <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
          Staging is explicit — committing never auto-stages files.
        </p>
        <textarea
          className="mt-3 min-h-[8rem] w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
          value={props.commitMessage}
          onChange={(e) => props.onCommitMessage(e.target.value)}
          placeholder="Commit message"
        />
        <label className="mt-3 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
          <input
            type="checkbox"
            checked={props.amend}
            onChange={(e) => props.onAmend(e.target.checked)}
          />
          Amend last commit
        </label>
        {props.commitHint ? (
          <p className="mt-2 text-xs text-[var(--color-danger)]">{props.commitHint}</p>
        ) : null}
        <Button
          className="mt-4"
          onClick={props.onCommit}
          disabled={props.commitDisabled}
          loading={props.busy}
        >
          Commit
        </Button>
      </div>
    </section>
  );
}

function HistoryPanel({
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
}: {
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  commits: Awaited<ReturnType<typeof nativeApi.listRepositoryCommits>>["commits"];
  selectedCommit: string | null;
  onSelectCommit: (hash: string) => void;
  selectedPath: string | null;
  onSelectPath: (path: string) => void;
  commitFiles: { path: string; status: string }[] | undefined;
  diff: ReturnType<typeof useRepositoryDiffQuery>["data"];
  diffLoading: boolean;
  onLoadMore: () => void;
  hasMore: boolean;
}) {
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] animate-in-fade">
      <div>
        <Input
          placeholder="Search commits…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
        {loading ? (
          <LoadingState className="mt-4" label="Loading history…" />
        ) : (
          <ul className="mt-4 max-h-[28rem] space-y-2 overflow-auto">
            {commits.map((commit) => (
              <li key={commit.hash}>
                <button
                  type="button"
                  className={`w-full rounded-[var(--radius-md)] border px-3 py-2 text-left text-sm ${
                    selectedCommit === commit.hash
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)]"
                      : "border-[var(--color-border)] hover:bg-[var(--color-bg-subtle)]"
                  }`}
                  onClick={() => onSelectCommit(commit.hash)}
                >
                  <p className="font-mono text-xs text-[var(--color-text-subtle)]">
                    {commit.shortHash}
                  </p>
                  <p className="font-medium">{commit.subject}</p>
                  <p className="text-xs text-[var(--color-text-subtle)]">
                    {commit.authorName} · {commit.authoredAt}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
        {hasMore ? (
          <Button className="mt-3" variant="secondary" size="sm" onClick={() => void onLoadMore()}>
            Load more
          </Button>
        ) : null}
      </div>
      <div className="space-y-4">
        {selectedCommit ? (
          <>
            <h3 className="text-sm font-semibold">Files</h3>
            <ul className="max-h-48 space-y-1 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] p-2">
              {(commitFiles ?? []).map((file) => (
                <li key={file.path}>
                  <button
                    type="button"
                    className={`w-full rounded px-2 py-1 text-left font-mono text-xs ${
                      selectedPath === file.path
                        ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                        : "hover:bg-[var(--color-bg-subtle)]"
                    }`}
                    onClick={() => onSelectPath(file.path)}
                  >
                    {file.status} {file.path}
                  </button>
                </li>
              ))}
            </ul>
            <DiffViewer
              diff={diff}
              isLoading={diffLoading}
              error={null}
            />
          </>
        ) : (
          <EmptyState
            title="Select a commit"
            description="Pick a commit to inspect changed files and diffs."
          />
        )}
      </div>
    </section>
  );
}

function BranchesPanel({
  loading,
  branches,
  currentBranch,
  onCheckout,
  onCreate,
  onRename,
  onDelete,
}: {
  loading: boolean;
  branches: GitBranch[];
  currentBranch?: string | null;
  onCheckout: (name: string) => void;
  onCreate: (name: string, checkout: boolean) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
}) {
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  if (loading) return <LoadingState label="Loading branches…" />;

  const local = branches.filter((b) => !b.isRemote);
  const remote = branches.filter((b) => b.isRemote);

  return (
    <section className="space-y-6 animate-in-fade">
      <div className="flex flex-wrap items-end gap-2">
        <Input
          placeholder="New branch name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <Button
          onClick={() => {
            if (!newName.trim()) return;
            onCreate(newName.trim(), true);
            setNewName("");
          }}
        >
          Create & checkout
        </Button>
      </div>
      <BranchTable
        title="Local branches"
        branches={local}
        currentBranch={currentBranch}
        onCheckout={onCheckout}
        onRename={(name) => {
          setRenameTarget(name);
          setRenameValue(name);
        }}
        onDelete={onDelete}
      />
      <BranchTable
        title="Remote branches"
        branches={remote}
        currentBranch={currentBranch}
        onCheckout={onCheckout}
        onRename={() => undefined}
        onDelete={() => undefined}
        remoteMode
      />
      <Dialog
        open={Boolean(renameTarget)}
        title="Rename branch"
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (renameTarget && renameValue.trim()) {
                  onRename(renameTarget, renameValue.trim());
                  setRenameTarget(null);
                }
              }}
            >
              Rename
            </Button>
          </>
        }
      >
        <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
      </Dialog>
    </section>
  );
}

function BranchTable({
  title,
  branches,
  currentBranch,
  onCheckout,
  onRename,
  onDelete,
  remoteMode,
}: {
  title: string;
  branches: GitBranch[];
  currentBranch?: string | null;
  onCheckout: (name: string) => void;
  onRename: (name: string) => void;
  onDelete: (name: string) => void;
  remoteMode?: boolean;
}) {
  return (
  <Table
    rows={branches}
    rowKey={(row) => row.name}
    empty={<EmptyState title={`No ${title.toLowerCase()}`} description="" />}
    columns={[
      {
        id: "name",
        header: title,
        cell: (row) => (
          <span className="font-mono text-xs">
            {row.name}
            {row.isCurrent ? " · current" : ""}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: (row) =>
          remoteMode ? null : (
            <div className="flex justify-end gap-1">
              {!row.isCurrent ? (
                <Button size="sm" variant="ghost" onClick={() => onCheckout(row.name)}>
                  Checkout
                </Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => onRename(row.name)}>
                Rename
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={row.isCurrent || row.name === currentBranch}
                onClick={() => {
                  if (row.isCurrent || row.name === currentBranch) return;
                  if (window.confirm(`Delete branch ${row.name}?`)) onDelete(row.name);
                }}
              >
                Delete
              </Button>
            </div>
          ),
      },
    ]}
  />
  );
}

function RemotesPanel({
  loading,
  remotes,
  currentBranch,
  onAdd,
  onSetUrl,
  onRemove,
  onFetch,
  onPull,
  onPush,
}: {
  loading: boolean;
  remotes: GitRemote[];
  currentBranch: string;
  onAdd: (name: string, url: string) => void;
  onFetch: (remote: string | null) => void;
  onPull: (remote: string | null, branch: string | null) => void;
  onPush: (remote: string, branch: string) => void;
  onSetUrl: (name: string, url: string) => void;
  onRemove: (name: string) => void;
}) {
  const [name, setName] = useState("origin");
  const [url, setUrl] = useState("");
  const [editRemote, setEditRemote] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");

  if (loading) return <LoadingState label="Loading remotes…" />;

  return (
    <section className="space-y-6 animate-in-fade">
      <RemotesToolbar
        name={name}
        url={url}
        onName={setName}
        onUrl={setUrl}
        onAdd={() => {
          if (name.trim() && url.trim()) onAdd(name.trim(), url.trim());
        }}
        onFetch={() => onFetch(null)}
        onPull={() => onPull(null, currentBranch)}
        onPush={() => onPush(name.trim() || "origin", currentBranch)}
      />
      <Table
        rows={remotes}
        rowKey={(row) => row.name}
        empty={<EmptyState title="No remotes" description="Add a remote to push or pull." />}
        columns={[
          { id: "name", header: "Name", cell: (row) => row.name },
          {
            id: "fetch",
            header: "Fetch URL",
            className: "font-mono text-xs",
            cell: (row) => row.fetchUrl,
          },
          {
            id: "actions",
            header: "",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => onFetch(row.name)}>
                  Fetch
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditRemote(row.name);
                    setEditUrl(row.fetchUrl);
                  }}
                >
                  Edit URL
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Remove remote ${row.name}?`)) onRemove(row.name);
                  }}
                >
                  Remove
                </Button>
              </div>
            ),
          },
        ]}
      />
      <Dialog
        open={Boolean(editRemote)}
        title="Edit remote URL"
        onClose={() => setEditRemote(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditRemote(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editRemote && editUrl.trim()) {
                  onSetUrl(editRemote, editUrl.trim());
                  setEditRemote(null);
                }
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} />
      </Dialog>
    </section>
  );
}

function RemotesToolbar({
  name,
  url,
  onName,
  onUrl,
  onAdd,
  onFetch,
  onPull,
  onPush,
}: {
  name: string;
  url: string;
  onName: (v: string) => void;
  onUrl: (v: string) => void;
  onAdd: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-4">
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Remote name" value={name} onChange={(e) => onName(e.target.value)} />
        <Input
          className="min-w-[16rem] flex-1"
          placeholder="URL"
          value={url}
          onChange={(e) => onUrl(e.target.value)}
        />
        <Button onClick={onAdd}>Add remote</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onFetch}>
          Fetch
        </Button>
        <Button variant="secondary" size="sm" onClick={onPull}>
          Pull
        </Button>
        <Button variant="secondary" size="sm" onClick={onPush}>
          Push
        </Button>
      </div>
    </div>
  );
}