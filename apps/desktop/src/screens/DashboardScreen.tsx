import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, LoadingState, cn } from "@gitmanager/ui";
import type { Repository } from "@gitmanager/shared-types";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { ContributorActivityPanel } from "@/components/dashboard/ContributorActivity";
import { LibraryVisuals } from "@/components/dashboard/LibraryVisuals";
import { WorkspacePulse } from "@/components/dashboard/WorkspacePulse";
import { WorkspaceTimeline } from "@/components/dashboard/WorkspaceTimeline";
import { ResizableColumns } from "@/components/shell/ResizableColumns";
import { formatDualCalendarDate } from "@/lib/commit-date";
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
    <li className="group flex items-stretch rounded-[var(--radius-md)] transition-colors hover:bg-[var(--color-bg-subtle)]">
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

  const remoteCount = repos.filter((repo) => Boolean(repo.remoteUrl)).length;
  const folderedCount = repos.filter((repo) => repo.groupId != null).length;
  const today = formatDualCalendarDate(new Date().toISOString());

  return (
    <div className="relative flex h-full flex-col overflow-auto forge-scroll">
      <VorixMotionArt
        variant="cosmos"
        className="pointer-events-none absolute inset-0 opacity-30"
        title="Workspace ambient field"
      />
      <CartoonSpiderCorners uid="dashboard" density="single" />
      <header className="relative shrink-0 border-b border-[var(--color-border)] px-6 py-4">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Workspace
            </p>
            <h1 className="mt-1 truncate text-lg font-semibold tracking-tight text-[var(--color-text)]">
              {activeWorkspace?.name ?? "Home"}
            </h1>
            {activeWorkspace?.rootPath ? (
              <p className="mt-1 truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                {activeWorkspace.rootPath}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setView("welcome")}>
              New workspace
            </Button>
            <Button size="sm" onClick={() => openAddRepository("register")}>
              Add repository
            </Button>
          </div>
        </div>
      </header>

      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-6">
        {repositoriesQuery.isLoading ? (
          <LoadingState label="Loading repositories…" />
        ) : repos.length === 0 ? (
          <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-6 py-8 shadow-[var(--shadow-sm)]">
            <VorixMotionArt
              variant="emblem"
              className="pointer-events-none absolute -end-1 top-2 h-24 w-24 opacity-55"
              title="VORIX mark"
            />
            <p className="relative text-base font-semibold text-[var(--color-text)]">
              Add your first repository
            </p>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--color-text-muted)]">
              Open one repo, import a whole Projects folder, clone from a URL, or start a
              new empty Git repo.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => openAddRepository("register")}>Open one repo</Button>
              <Button variant="ghost" onClick={() => openAddRepository("discover")}>
                Import many
              </Button>
              <Button variant="secondary" onClick={() => openAddRepository("clone")}>
                Clone from URL
              </Button>
              <Button variant="secondary" onClick={() => openAddRepository("init")}>
                Start new
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Repositories"
                value={String(repos.length)}
                hint={`${remoteCount} with remote`}
                meter={repos.length === 0 ? 0 : remoteCount / repos.length}
              />
              <StatCard
                label="Recent"
                value={String(recent.length)}
                hint="Opened lately"
                meter={repos.length === 0 ? 0 : recent.length / repos.length}
                tone="neon"
              />
              <StatCard
                label="Favorites"
                value={String(favorites.length)}
                hint={`${folderedCount} in folders`}
                meter={repos.length === 0 ? 0 : favorites.length / repos.length}
              />
            </section>

            <section className="flex flex-wrap items-end justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-3 shadow-[var(--shadow-sm)]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                  Today · امروز
                </p>
                <p className="mt-1 text-sm text-[var(--color-text)]">{today.gregorian}</p>
              </div>
              <p dir="rtl" className="text-sm font-medium text-[var(--color-accent)]">
                {today.jalali}
              </p>
            </section>

            <WorkspacePulse
              repositories={repos}
              onOpenRepository={(id) => openRepository(id)}
            />

            <LibraryVisuals
              repositories={repos}
              groups={groups}
              recent={recentEntries}
              favoriteCount={favorites.length}
            />

            <WorkspaceTimeline
              repositories={repos}
              onOpenCommit={(repositoryId) => {
                openRepository(repositoryId, "history");
              }}
            />

            <ContributorActivityPanel
              contributors={contributorsQuery.data?.contributors ?? []}
              loading={contributorsQuery.isLoading}
              error={
                contributorsQuery.isError
                  ? contributorsQuery.error instanceof Error
                    ? contributorsQuery.error.message
                    : "Could not load contributor activity"
                  : null
              }
              scannedRepos={contributorsQuery.data?.scannedRepositoryCount}
              totalRepos={contributorsQuery.data?.repositoryCount}
            />

            <ResizableColumns
              storageKey="dashboard-lists"
              stackBelow={720}
              className="min-h-[12rem] gap-0"
              panes={[
                {
                  id: "recent",
                  defaultSize: 420,
                  minSize: 240,
                  maxSize: 720,
                  className: "!border-e-0 bg-transparent",
                  children: (
                    <section className="min-h-0 flex-1 pe-3">
                      <div className="mb-3 flex items-baseline justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                          Recent
                        </h2>
                      </div>
                      {recent.length === 0 ? (
                        <EmptyState compact title="No recent repositories" />
                      ) : (
                        <ul className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-1.5 shadow-[var(--shadow-sm)]">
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
                  ),
                },
                {
                  id: "favorites",
                  defaultSize: 420,
                  flex: true,
                  minSize: 240,
                  className: "!border-e-0 bg-transparent",
                  children: (
                    <section className="min-h-0 flex-1 ps-3">
                      <div className="mb-3 flex items-baseline justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                          Favorites
                        </h2>
                      </div>
                      {favorites.length === 0 ? (
                        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] px-4 py-6">
                          <p className="text-xs text-[var(--color-text-subtle)]">
                            Star repositories from Recent to pin them here.
                          </p>
                        </div>
                      ) : (
                        <ul className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-1.5 shadow-[var(--shadow-sm)]">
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
                      )}
                    </section>
                  ),
                },
              ]}
            />
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  meter,
  tone = "accent",
}: {
  label: string;
  value: string;
  hint: string;
  meter: number;
  tone?: "accent" | "neon";
}) {
  const width = Math.max(4, Math.round(Math.min(1, Math.max(0, meter)) * 100));
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-3 shadow-[var(--shadow-sm)]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--color-text)]">
        {value}
      </p>
      <p className="mt-1 text-[10px] text-[var(--color-text-subtle)]">{hint}</p>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-[var(--color-bg-muted)]">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{
            width: `${width}%`,
            background: tone === "neon" ? "var(--color-neon)" : "var(--color-accent)",
          }}
        />
      </div>
    </div>
  );
}
