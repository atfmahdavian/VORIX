import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, LoadingState, cn } from "@gitmanager/ui";
import type { Repository } from "@gitmanager/shared-types";
import { ActivityDashboard } from "@/components/dashboard/ActivityDashboard";
import { WorkspacePulse } from "@/components/dashboard/WorkspacePulse";
import {
  queryKeys,
  useFavoriteRepositoriesQuery,
  useRecentRepositoriesQuery,
  useRepositoriesQuery,
  useRepositoryGroupsQuery,
  useWorkspaceContributorActivityQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { nativeApi } from "@/services/native";
import { HomeLanding } from "@/screens/HomeLanding";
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
    <button
      type="button"
      className={cn(
        "flex size-7 items-center justify-center rounded-[var(--radius-sm)] text-sm transition-colors",
        favorited
          ? "text-[var(--color-warning)]"
          : "text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
      )}
      aria-pressed={favorited}
      title={favorited ? "Remove from favorites" : "Add to favorites"}
      disabled={busy}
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
    </button>
  );
}

function RepoListItem({
  repo,
  favorited,
  onOpen,
  onToggleFavorite,
}: {
  repo: Repository;
  favorited: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  return (
    <li className="gm-interactive group flex items-center rounded-[var(--radius-md)] hover:bg-[var(--color-bg-subtle)]">
      <FavoriteToggle
        repositoryId={repo.id}
        favorited={favorited}
        onToggled={onToggleFavorite}
      />
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col gap-0.5 px-2 py-2.5 text-start"
        onClick={onOpen}
      >
        <span className="truncate text-sm font-medium text-[var(--color-text)]">
          {repo.name}
        </span>
        <span className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
          {repo.path}
        </span>
      </button>
    </li>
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
  const groupsQuery = useRepositoryGroupsQuery(workspaceId);
  const recentQuery = useRecentRepositoriesQuery();
  const favoritesQuery = useFavoriteRepositoriesQuery();
  const contributorsQuery = useWorkspaceContributorActivityQuery(workspaceId);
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
      <HomeLanding
        onSetupWorkspace={() => setView("welcome")}
        onOpenSettings={() => setView("settings")}
      />
    );
  }

  const repos = repositoriesQuery.data ?? [];
  const groups = groupsQuery.data ?? [];
  const recentEntries = recentQuery.data ?? [];
  const recent = recentEntries
    .map((entry) => entry.repository)
    .filter((repo): repo is Repository => Boolean(repo));
  const favorites = (favoritesQuery.data ?? [])
    .map((entry) => entry.repository)
    .filter((repo): repo is Repository => Boolean(repo));

  return (
    <div className="relative flex h-full flex-col overflow-auto forge-scroll">
      <header className="relative shrink-0 border-b border-[var(--color-border)] px-6 py-4">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--color-text)]">
              {activeWorkspace?.name ?? "Home"}
            </h1>
          </div>
          <Button size="sm" onClick={() => openAddRepository("register")}>
            Add repository
          </Button>
        </div>
      </header>

      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-6">
        {repositoriesQuery.isLoading ? (
          <LoadingState label="Loading repositories…" />
        ) : repos.length === 0 ? (
          <section className="px-1 py-6">
            <p className="text-base font-semibold text-[var(--color-text)]">
              Add a repository
            </p>
            <p className="mt-2 max-w-md text-sm text-[var(--color-text-muted)]">
              Open a local repo, clone a URL, or import a folder.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => openAddRepository("register")}>Open</Button>
              <Button variant="secondary" onClick={() => openAddRepository("clone")}>
                Clone
              </Button>
              <Button variant="ghost" onClick={() => openAddRepository("discover")}>
                Import folder
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                  Recent
                </h2>
                <p className="text-[11px] text-[var(--color-text-subtle)]">
                  {repos.length} total
                </p>
              </div>
              {recent.length === 0 ? (
                <EmptyState compact title="No recent repositories" />
              ) : (
                <ul className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-1.5">
                  {recent.map((repo) => (
                    <RepoListItem
                      key={repo.id}
                      repo={repo}
                      favorited={favoriteIds.has(repo.id)}
                      onOpen={() => void openRepositoryRow(repo)}
                      onToggleFavorite={invalidateFavorites}
                    />
                  ))}
                </ul>
              )}
            </section>

            {favorites.length > 0 ? (
              <section>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                  Favorites
                </h2>
                <ul className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-1.5">
                  {favorites.map((repo) => (
                    <RepoListItem
                      key={repo.id}
                      repo={repo}
                      favorited
                      onOpen={() => void openRepositoryRow(repo)}
                      onToggleFavorite={invalidateFavorites}
                    />
                  ))}
                </ul>
              </section>
            ) : null}

            <WorkspacePulse
              repositories={repos}
              onOpenRepository={(id) => openRepository(id)}
              compact
            />

            <details className="text-sm text-[var(--color-text-muted)]" open>
              <summary className="cursor-pointer select-none py-1 hover:text-[var(--color-text)]">
                More · activity & insights
              </summary>
              <div className="mt-4 space-y-4">
                <ActivityDashboard
                  repositories={repos}
                  groups={groups}
                  recent={recentEntries}
                  favoriteCount={favorites.length}
                  contributors={contributorsQuery.data?.contributors ?? []}
                  contributorsLoading={contributorsQuery.isLoading}
                  contributorsError={
                    contributorsQuery.isError
                      ? contributorsQuery.error instanceof Error
                        ? contributorsQuery.error.message
                        : "Could not load contributor activity"
                      : null
                  }
                  scannedRepos={contributorsQuery.data?.scannedRepositoryCount}
                  totalRepos={contributorsQuery.data?.repositoryCount}
                  onOpenCommit={(repositoryId, hash) => {
                    openRepository(repositoryId, "history", hash);
                  }}
                />
                <button
                  type="button"
                  className="text-[12px] text-[var(--color-accent)] hover:underline"
                  onClick={() => setView("welcome")}
                >
                  New workspace…
                </button>
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
