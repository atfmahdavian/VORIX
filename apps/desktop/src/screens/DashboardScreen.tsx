import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, LoadingState, Table, Tooltip } from "@gitmanager/ui";
import type { Repository } from "@gitmanager/shared-types";
import { CloneRepositoryDialog } from "@/components/repository/CloneRepositoryDialog";
import { DiscoverRepositoryDialog } from "@/components/repository/DiscoverRepositoryDialog";
import { InitRepositoryDialog } from "@/components/repository/InitRepositoryDialog";
import {
  queryKeys,
  useFavoriteRepositoriesQuery,
  useRecentRepositoriesQuery,
  useRepositoriesQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

export function DashboardScreen() {
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const openRepository = useUiStore((s) => s.openRepository);

  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;

  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const recentQuery = useRecentRepositoriesQuery();
  const favoritesQuery = useFavoriteRepositoriesQuery();
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [initOpen, setInitOpen] = useState(false);

  const activeWorkspace = useMemo(
    () => workspacesQuery.data?.find((w) => w.id === workspaceId) ?? null,
    [workspacesQuery.data, workspaceId],
  );

  const invalidateRepos = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.recent }),
    ]);
  };

  const registerRepository = async () => {
    if (!workspaceId) {
      setError("Create a workspace before registering repositories.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const path = await nativeApi.selectDirectory();
      if (!path) return;
      const repo = await nativeApi.registerRepository({
        path,
        workspaceId,
      });
      await nativeApi.markRepositoryOpened(repo.id);
      await invalidateRepos();
      openRepository(repo.id);
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Failed to register repository.",
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (repositoryId: string) => {
    await nativeApi.toggleFavoriteRepository(repositoryId);
    await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
  };

  const openRepositoryRow = async (repository: Repository) => {
    await nativeApi.markRepositoryOpened(repository.id);
    await queryClient.invalidateQueries({ queryKey: queryKeys.recent });
    openRepository(repository.id);
  };

  if (workspacesQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingState label="Loading workspaces…" />
      </div>
    );
  }

  if (!workspacesQuery.data || workspacesQuery.data.length === 0) {
    return (
      <div className="mx-auto flex min-h-full max-w-2xl items-center px-8 py-12">
        <EmptyState
          title="No workspaces yet"
          description="Create a workspace from Onboarding to begin registering local repositories."
          action={<Button onClick={() => setView("welcome")}>Go to onboarding</Button>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-8 py-8">
      <header className="animate-in-slide">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-subtle)]">
          Dashboard
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {activeWorkspace?.name ?? "Repositories"}
            </h1>
            <p className="mt-1 font-mono text-xs text-[var(--color-text-subtle)]">
              {activeWorkspace?.rootPath}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setView("welcome")}>
              Add workspace
            </Button>
            <Button variant="secondary" onClick={() => setDiscoverOpen(true)}>
              Discover
            </Button>
            <Button variant="secondary" onClick={() => setCloneOpen(true)}>
              Clone
            </Button>
            <Button variant="secondary" onClick={() => setInitOpen(true)}>
              Initialize
            </Button>
            <Button onClick={registerRepository} loading={busy}>
              Register repository
            </Button>
          </div>
        </div>
        {workspacesQuery.data.length > 1 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {workspacesQuery.data.map((workspace) => (
              <button
                key={workspace.id}
                type="button"
                className={`rounded-[var(--radius-md)] border px-3 py-1.5 text-sm transition-colors ${
                  workspace.id === workspaceId
                    ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)]"
                }`}
                onClick={() => setActiveWorkspaceId(workspace.id)}
              >
                {workspace.name}
              </button>
            ))}
          </div>
        ) : null}
        {error ? (
          <p className="mt-3 text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </header>

      <section className="animate-in-fade">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Registered repositories
          </h2>
          <span className="text-xs text-[var(--color-text-subtle)]">
            {repositoriesQuery.data?.length ?? 0} total
          </span>
        </div>
        {repositoriesQuery.isLoading ? (
          <LoadingState label="Loading repositories…" />
        ) : (
          <Table
            rows={repositoriesQuery.data ?? []}
            rowKey={(row) => row.id}
            onRowClick={(row) => void openRepositoryRow(row)}
            empty={
              <EmptyState
                title="No repositories registered"
                description="Register, discover, clone, or initialize a repository. Status is always refreshed from the real repository — nothing is fabricated."
                action={
                  <Button onClick={registerRepository} loading={busy}>
                    Register repository
                  </Button>
                }
              />
            }
            columns={[
              {
                id: "name",
                header: "Name",
                cell: (row) => <span className="font-medium">{row.name}</span>,
              },
              {
                id: "path",
                header: "Path",
                className: "font-mono text-xs",
                cell: (row) => row.path,
              },
              {
                id: "remote",
                header: "Remote",
                className: "font-mono text-xs",
                cell: (row) => row.remoteUrl ?? "—",
              },
              {
                id: "actions",
                header: "",
                cell: (row) => (
                  <Tooltip content="Toggle favorite">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        void toggleFavorite(row.id);
                      }}
                    >
                      ★
                    </Button>
                  </Tooltip>
                ),
              },
            ]}
          />
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Recent
          </h2>
          {recentQuery.data && recentQuery.data.length > 0 ? (
            <ul className="space-y-2">
              {recentQuery.data.map((item) => (
                <li key={item.repositoryId}>
                  <button
                    type="button"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3 py-2 text-left hover:bg-[var(--color-bg-subtle)]"
                    onClick={() => {
                      if (item.repositoryId) openRepository(item.repositoryId);
                    }}
                  >
                    <p className="text-sm font-medium">
                      {item.repository?.name ?? item.repositoryId}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--color-text-subtle)]">
                      {item.openedAt}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No recent repositories"
              description="Opening a repository from the table records it here."
            />
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Favorites
          </h2>
          {favoritesQuery.data && favoritesQuery.data.length > 0 ? (
            <ul className="space-y-2">
              {favoritesQuery.data.map((item) => (
                <li key={item.repositoryId}>
                  <button
                    type="button"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3 py-2 text-left text-sm hover:bg-[var(--color-bg-subtle)]"
                    onClick={() => openRepository(item.repositoryId)}
                  >
                    {item.repository?.name ?? item.repositoryId}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No favorites"
              description="Use the star action on a repository row to pin it."
            />
          )}
        </section>
      </div>

      <DiscoverRepositoryDialog
        open={discoverOpen}
        workspaceId={workspaceId}
        onClose={() => setDiscoverOpen(false)}
        onComplete={() => void invalidateRepos()}
      />
      <CloneRepositoryDialog
        open={cloneOpen}
        workspaceId={workspaceId}
        onClose={() => setCloneOpen(false)}
        onComplete={() => void invalidateRepos()}
      />
      <InitRepositoryDialog
        open={initOpen}
        workspaceId={workspaceId}
        onClose={() => setInitOpen(false)}
        onComplete={() => void invalidateRepos()}
      />
    </div>
  );
}