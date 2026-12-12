import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, LoadingState, cn } from "@gitmanager/ui";
import type { Repository } from "@gitmanager/shared-types";
import { CartoonSpider } from "@/components/art/CartoonSpider";
import { ActivityDashboard } from "@/components/dashboard/ActivityDashboard";
import { WorkspacePulse } from "@/components/dashboard/WorkspacePulse";
import {
  CloneActionIcon,
  ImportManyActionIcon,
  InitActionIcon,
  OpenRepoActionIcon,
} from "@/components/shell/TreeIcons";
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
  const { t } = useTranslation();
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
      title={favorited ? t("dash.favoriteRemove") : t("dash.favoriteAdd")}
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
        <span className="truncate forge-mono text-micro text-[var(--color-text-subtle)]">
          {repo.path}
        </span>
      </button>
    </li>
  );
}

export function DashboardScreen() {
  const { t } = useTranslation();
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const openRepository = useUiStore((s) => s.openRepository);
  const openAddRepository = useUiStore((s) => s.openAddRepository);
  const setCreateWorkspaceOpen = useUiStore((s) => s.setCreateWorkspaceOpen);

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
        <LoadingState label={t("dash.loadingWorkspaces")} />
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
              {activeWorkspace?.name ?? t("dash.home")}
            </h1>
            <p className="mt-0.5 truncate text-micro text-[var(--color-text-subtle)]">
              {t("dash.reposCount", { count: repos.length })}
              {groups.length > 0
                ? ` · ${t("dash.foldersCount", { count: groups.length })}`
                : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setCreateWorkspaceOpen(true)}
            >
              {t("dash.newWorkspace")}
            </Button>
            <Button size="sm" onClick={() => openAddRepository("register")}>
              {t("dash.addRepository")}
            </Button>
          </div>
        </div>
      </header>

      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-6">
        {repositoriesQuery.isLoading ? (
          <LoadingState label={t("dash.loadingRepos")} />
        ) : repos.length === 0 ? (
          <section className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="gm-glass relative overflow-hidden rounded-[var(--radius-lg)] p-4">
              <CartoonSpider
                uid="dash-empty"
                path="perch"
                size={34}
                className="absolute end-3 top-3 opacity-60"
                title=""
              />
              <p className="text-micro font-semibold uppercase tracking-[0.14em] text-[var(--color-accent)]">
                {t("dash.startHere")}
              </p>
              <h2 className="mt-1 text-base font-semibold tracking-tight text-[var(--color-text)]">
                {t("dash.emptyTitle")}
              </h2>
              <p className="mt-1 max-w-xl text-caption leading-relaxed text-[var(--color-text-muted)]">
                {t("dash.emptyDesc")}
              </p>
              <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      id: "register" as const,
                      label: t("shell.openOneRepo"),
                      hint: t("shell.openOneHint"),
                      icon: <OpenRepoActionIcon />,
                    },
                    {
                      id: "discover" as const,
                      label: t("shell.importManyRepos"),
                      hint: t("shell.importManyHint"),
                      icon: <ImportManyActionIcon />,
                    },
                    {
                      id: "clone" as const,
                      label: t("shell.cloneFromUrl"),
                      hint: t("shell.cloneHint"),
                      icon: <CloneActionIcon />,
                    },
                    {
                      id: "init" as const,
                      label: t("shell.startNewRepo"),
                      hint: t("shell.initHint"),
                      icon: <InitActionIcon />,
                    },
                  ]
                ).map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className="gm-glass-chip flex items-start gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 text-start transition-colors hover:border-[var(--color-accent)]"
                    onClick={() => openAddRepository(action.id)}
                  >
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-muted)] text-[var(--color-accent)]">
                      {action.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--color-text)]">
                        {action.label}
                      </span>
                      <span className="mt-0.5 block text-micro leading-snug text-[var(--color-text-subtle)]">
                        {action.hint}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="gm-glass rounded-[var(--radius-lg)] p-3.5">
                <h3 className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                  {t("dash.whatNext")}
                </h3>
                <ol className="mt-2 space-y-2">
                  {[t("dash.step1"), t("dash.step2"), t("dash.step3")].map((step, index) => (
                    <li key={step} className="flex items-start gap-2 text-micro leading-relaxed text-[var(--color-text-muted)]">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-muted)] text-micro font-semibold text-[var(--color-accent)]">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="gm-glass rounded-[var(--radius-lg)] p-3.5">
                <h3 className="text-micro font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                  {t("dash.keyboard")}
                </h3>
                <p className="mt-2 flex items-center justify-between gap-2 text-micro text-[var(--color-text-muted)]">
                  <span>{t("dash.runCommand")}</span>
                  <span className="forge-mono text-micro text-[var(--color-text-subtle)]">⌘K</span>
                </p>
                <p className="mt-1 text-micro leading-relaxed text-[var(--color-text-subtle)]">
                  {t("dash.keyboardHint")}
                </p>
              </div>
            </div>

            {recent.length > 0 ? (
              <div className="lg:col-span-2">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                    {t("dash.recentlyOpened")}
                  </h2>
                  <p className="text-micro text-[var(--color-text-subtle)]">
                    {t("dash.fromOtherWorkspaces")}
                  </p>
                </div>
                <ul className="gm-glass rounded-[var(--radius-lg)] p-1.5">
                  {recent.slice(0, 5).map((repo) => (
                    <RepoListItem
                      key={repo.id}
                      repo={repo}
                      favorited={favoriteIds.has(repo.id)}
                      onOpen={() => void openRepositoryRow(repo)}
                      onToggleFavorite={invalidateFavorites}
                    />
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : (
          <>
            <WorkspacePulse
              repositories={repos}
              onOpenRepository={(id) => openRepository(id)}
              compact
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <section>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                    {t("dash.recent")}
                  </h2>
                  <p className="text-micro text-[var(--color-text-subtle)]">
                    {t("dash.totalCount", { count: repos.length })}
                  </p>
                </div>
                {recent.length === 0 ? (
                  <EmptyState compact title={t("dash.noRecentRepos")} />
                ) : (
                  <ul className="gm-glass rounded-[var(--radius-lg)] p-1.5">
                    {recent.slice(0, 6).map((repo) => (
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

              <section>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                    {t("dash.favorites")}
                  </h2>
                  <p className="text-micro text-[var(--color-text-subtle)]">
                    {favorites.length > 0
                      ? t("dash.pinnedCount", { count: favorites.length })
                      : t("dash.starRepo")}
                  </p>
                </div>
                {favorites.length > 0 ? (
                  <ul className="gm-glass rounded-[var(--radius-lg)] p-1.5">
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
                ) : (
                  <div className="gm-glass-chip rounded-[var(--radius-lg)] border-dashed p-3">
                    <p className="text-micro leading-relaxed text-[var(--color-text-muted)]">
                      {t("dash.starHint")}
                    </p>
                  </div>
                )}
              </section>
            </div>

            <section>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                  {t("dash.activityInsights")}
                </h2>
                <p className="text-micro text-[var(--color-text-subtle)]">
                  {t("dash.activitySubtitle")}
                </p>
              </div>
              <div className="space-y-4">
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
                        : t("dash.contributorsError")
                      : null
                  }
                  scannedRepos={contributorsQuery.data?.scannedRepositoryCount}
                  totalRepos={contributorsQuery.data?.repositoryCount}
                  onOpenCommit={(repositoryId, hash) => {
                    openRepository(repositoryId, "history", hash);
                  }}
                />
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
