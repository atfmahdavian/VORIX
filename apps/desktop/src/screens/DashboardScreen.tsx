import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, LoadingState } from "@gitmanager/ui";
import type { Repository } from "@gitmanager/shared-types";
import {
  queryKeys,
  useFavoriteRepositoriesQuery,
  useRecentRepositoriesQuery,
  useRepositoriesQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

function FavoriteToggle({
  repositoryId,
  favorited,
  onToggled,
}: {
  repositoryId: string;
  favorited: boolean;
  onToggled: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={busy}
      aria-pressed={favorited}
      title={favorited ? "Remove from favorites" : "Add to favorites"}
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        setBusy(true);
        void nativeApi
          .toggleFavoriteRepository(repositoryId)
          .then(() => onToggled())
          .finally(() => setBusy(false));
      }}
    >
      {favorited ? "★" : "☆"}
    </Button>
  );
}

export function DashboardScreen() {
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const openRepository = useUiStore((s) => s.openRepository);
  const openAddRepository = useUiStore((s) => s.openAddRepository);

  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const recentQuery = useRecentRepositoriesQuery();
  const favoritesQuery = useFavoriteRepositoriesQuery();
  const queryClient = useQueryClient();

  const favoriteIds = useMemo(
    () => new Set((favoritesQuery.data ?? []).map((entry) => entry.repositoryId)),
    [favoritesQuery.data],
  );

  const invalidateFavorites = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.favorites });

  const activeWorkspace = useMemo(
    () => workspacesQuery.data?.find((w) => w.id === workspaceId) ?? null,
    [workspacesQuery.data, workspaceId],
  );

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
      <div className="flex h-full items-center justify-center px-6">
        <EmptyState
          title="No workspace yet"
          description="Create a workspace to start registering local repositories."
          action={<Button onClick={() => setView("welcome")}>Set up workspace</Button>}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-auto forge-scroll">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-[var(--color-text)]">
            {activeWorkspace?.name ?? "Repositories"}
          </h1>
          <p className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {activeWorkspace?.rootPath}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setView("welcome")}>
            Add workspace
          </Button>
          <Button size="sm" onClick={() => openAddRepository("register")}>
            Add Repository
          </Button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-5">
        {repositoriesQuery.isLoading ? (
          <LoadingState label="Loading repositories…" />
        ) : !repositoriesQuery.data?.length ? (
          <EmptyState
            title="No repositories in this workspace"
            description="Open an existing Git repository, clone one, initialize a new one, or discover nearby repos."
            action={
              <Button onClick={() => openAddRepository("register")}>Add Repository</Button>
            }
          />
        ) : null}

        {repositoriesQuery.data?.length ? (
        <div className="grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="mb-2 text-xs font-medium text-[var(--color-text-subtle)]">
              Recent
            </h2>
            {(recentQuery.data ?? []).length === 0 ? (
              <EmptyState compact title="No recent repositories" />
            ) : (
              <ul className="divide-y divide-[var(--color-border)]">
                {(recentQuery.data ?? []).map((entry) => {
                  const repo = entry.repository;
                  if (!repo) return null;
                  return (
                    <li key={entry.repositoryId} className="flex items-stretch">
                      <div className="flex items-center pl-1">
                        <FavoriteToggle
                          repositoryId={entry.repositoryId}
                          favorited={favoriteIds.has(entry.repositoryId)}
                          onToggled={invalidateFavorites}
                        />
                      </div>
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 flex-col gap-0.5 px-2 py-2 text-left hover:bg-[var(--color-bg-subtle)]"
                        onClick={() => void openRepositoryRow(repo)}
                      >
                        <span className="text-sm">{repo.name}</span>
                        <span className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                          {repo.path}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-2 text-xs font-medium text-[var(--color-text-subtle)]">
              Favorites
            </h2>
            {(favoritesQuery.data ?? []).length === 0 ? (
              <EmptyState compact title="No favorites yet" />
            ) : (
              <ul className="divide-y divide-[var(--color-border)]">
                {(favoritesQuery.data ?? []).map((entry) => {
                  const repo = entry.repository;
                  if (!repo) return null;
                  return (
                    <li key={entry.repositoryId} className="flex items-stretch">
                      <div className="flex items-center pl-1">
                        <FavoriteToggle
                          repositoryId={entry.repositoryId}
                          favorited
                          onToggled={invalidateFavorites}
                        />
                      </div>
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 flex-col gap-0.5 px-2 py-2 text-left hover:bg-[var(--color-bg-subtle)]"
                        onClick={() => void openRepositoryRow(repo)}
                      >
                        <span className="text-sm">{repo.name}</span>
                        <span className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                          {repo.path}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        ) : null}
      </div>
    </div>
  );
}