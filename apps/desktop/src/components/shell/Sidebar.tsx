import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, Dialog, Dropdown, EmptyState, Input, LoadingState, cn } from "@gitmanager/ui";
import { BrandLogo } from "@/components/art/BrandLogo";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { ResizeEdge } from "@/components/shell/ResizableColumns";
import { RepositoryFolderList } from "@/components/shell/RepositoryFolderList";
import { readLayoutSizes } from "@/lib/layout-storage";
import {
  CloneActionIcon,
  ImportManyActionIcon,
  InitActionIcon,
  MenuRemoveIcon,
  NavChangesIcon,
  NavHomeIcon,
  NavSettingsIcon,
  OpenRepoActionIcon,
  RepoIcon,
  SidebarCollapseIcon,
  SidebarExpandIcon,
} from "@/components/shell/TreeIcons";
import {
  queryKeys,
  useRepositoriesQuery,
  useRepositoryGroupsQuery,
  useRepositoryStatusQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { isWorkingTreeClean } from "@/lib/repository-status";
import { nativeApi } from "@/services/native";
import { useUiStore, type AppView } from "@/stores/ui-store";

const NAV_ITEMS: {
  id: AppView;
  labelKey: "nav.home" | "nav.changes" | "nav.settings";
  icon: (props: { className?: string }) => ReactNode;
  tour?: string;
}[] = [
  { id: "dashboard", labelKey: "nav.home", icon: NavHomeIcon, tour: "tour-nav-home" },
  { id: "repository", labelKey: "nav.changes", icon: NavChangesIcon, tour: "tour-nav-changes" },
  { id: "settings", labelKey: "nav.settings", icon: NavSettingsIcon, tour: "tour-nav-settings" },
];

const SIDEBAR_DEFAULT_WIDTH = 280;
const SIDEBAR_MIN_WIDTH = 220;
const SIDEBAR_MAX_WIDTH = 480;

export function Sidebar() {
  const { t } = useTranslation();
  const currentView = useUiStore((s) => s.currentView);
  const setView = useUiStore((s) => s.setView);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = readLayoutSizes("sidebar");
    const value = saved?.[0];
    if (typeof value !== "number" || !Number.isFinite(value)) return SIDEBAR_DEFAULT_WIDTH;
    return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, value));
  });
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const openRepository = useUiStore((s) => s.openRepository);
  const openAddRepository = useUiStore((s) => s.openAddRepository);

  const settingsQuery = useSettingsQuery();
  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const groupsQuery = useRepositoryGroupsQuery(workspaceId);
  const statusQuery = useRepositoryStatusQuery(activeRepositoryId);
  const updateSettings = useUpdateSettingsMutation();
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState("");
  const [unregisterIds, setUnregisterIds] = useState<string[] | null>(null);
  const [unregisterBusy, setUnregisterBusy] = useState(false);
  const collapsed = settingsQuery.data?.sidebarCollapsed ?? false;

  const repositories = useMemo(() => {
    const list = repositoriesQuery.data ?? [];
    const q = filter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (repo) =>
        repo.name.toLowerCase().includes(q) || repo.path.toLowerCase().includes(q),
    );
  }, [repositoriesQuery.data, filter]);

  const libraryRepositories = useMemo(() => {
    if (!filter.trim()) return repositories;
    return repositories.map((repo) => ({ ...repo, groupId: null }));
  }, [repositories, filter]);

  const libraryGroups = filter.trim() ? [] : (groupsQuery.data ?? []);

  const activeStatus = useMemo(() => {
    if (!statusQuery.data) return null;
    const conflicted = statusQuery.data.entries.filter((entry) => {
      const xy = entry.xy.length >= 2 ? entry.xy : `${entry.xy} `;
      return (
        entry.kind === "unmerged" ||
        xy[0] === "U" ||
        xy[1] === "U" ||
        (xy[0] === "D" && xy[1] === "D")
      );
    }).length;
    return {
      branch: statusQuery.data.branch.head ?? null,
      dirty: !isWorkingTreeClean(statusQuery.data),
      ahead: statusQuery.data.branch.ahead,
      behind: statusQuery.data.branch.behind,
      conflicted,
    };
  }, [statusQuery.data]);

  const handleOpenRepository = useCallback(
    (repositoryId: string) => {
      void nativeApi.markRepositoryOpened(repositoryId);
      openRepository(repositoryId);
    },
    [openRepository],
  );

  const workspaceName =
    workspacesQuery.data?.find((w) => w.id === workspaceId)?.name ?? branding.displayName;
  const repoCount = repositoriesQuery.data?.length ?? 0;
  const hasRepos = repoCount > 0 || (groupsQuery.data?.length ?? 0) > 0;

  const unregister = async (repositoryIds: string[]) => {
    if (repositoryIds.length === 0) return;
    setUnregisterBusy(true);
    try {
      for (const repositoryId of repositoryIds) {
        await nativeApi.unregisterRepository(repositoryId);
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.recent });
      await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      if (activeRepositoryId && repositoryIds.includes(activeRepositoryId)) {
        useUiStore.getState().setActiveRepositoryId(null);
        setView("dashboard");
      }
      setUnregisterIds(null);
    } finally {
      setUnregisterBusy(false);
    }
  };

  const unregisterCount = unregisterIds?.length ?? 0;
  const unregisterTargets = useMemo(() => {
    if (!unregisterIds?.length) return [];
    const byId = new Map((repositoriesQuery.data ?? []).map((repo) => [repo.id, repo]));
    return unregisterIds.map((id) => {
      const repo = byId.get(id);
      return {
        id,
        name: repo?.name ?? "Repository",
        path: repo?.path ?? null,
      };
    });
  }, [unregisterIds, repositoriesQuery.data]);

  return (
    <aside
      className={cn(
        "relative flex shrink-0 flex-col border-e border-[var(--color-border)] bg-[var(--color-sidebar)]",
        collapsed &&
          "w-[var(--sidebar-collapsed-width)] transition-[width] duration-[var(--motion-normal)] ease-[var(--motion-ease)]",
      )}
      style={collapsed ? undefined : { width: sidebarWidth }}
    >
      <ResizeEdge
        value={sidebarWidth}
        min={SIDEBAR_MIN_WIDTH}
        max={SIDEBAR_MAX_WIDTH}
        onChange={setSidebarWidth}
        storageKey="sidebar"
        disabled={collapsed}
      />
      {!collapsed ? (
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] px-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <BrandLogo
                variant="mark"
                className="size-7 shrink-0"
                title={branding.displayName}
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold tracking-tight text-[var(--color-text)]">
                  {branding.displayName}
                </p>
                <p className="truncate text-[10px] text-[var(--color-text-subtle)]">
                  {workspaceName}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label={t("shell.collapse")}
            title={t("shell.collapse")}
            className="gm-sidebar-collapse"
            onClick={() => updateSettings.mutate({ sidebarCollapsed: true })}
          >
            <SidebarCollapseIcon />
          </button>
        </div>
      ) : null}

      {collapsed ? (
        <div className="gm-sidebar-rail">
          <button
            type="button"
            className="gm-sidebar-rail-brand"
            aria-label={t("shell.expand")}
            title={`${branding.displayName} — ${t("shell.expand")}`}
            onClick={() => updateSettings.mutate({ sidebarCollapsed: false })}
          >
            <BrandLogo
              variant="mark"
              className="size-full"
              title={branding.displayName}
            />
          </button>
          <div className="gm-sidebar-rail-sep" aria-hidden />
          <nav className="gm-sidebar-rail-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const disabled = item.id === "repository" && !activeRepositoryId;
              const active =
                currentView === item.id ||
                (item.id === "dashboard" && currentView === "welcome");
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={t(item.labelKey)}
                  aria-label={t(item.labelKey)}
                  aria-current={active ? "page" : undefined}
                  disabled={disabled}
                  data-tour={item.tour}
                  className={cn(
                    "gm-sidebar-rail-item",
                    active && "gm-sidebar-rail-item--active",
                  )}
                  onClick={() => {
                    if (disabled) return;
                    setView(item.id);
                  }}
                >
                  <Icon />
                </button>
              );
            })}
          </nav>
          <div className="gm-sidebar-rail-foot">
            <div className="gm-sidebar-rail-sep" aria-hidden />
            <button
              type="button"
              aria-label={t("shell.expand")}
              title={t("shell.expand")}
              className="gm-sidebar-rail-expand"
              onClick={() => updateSettings.mutate({ sidebarCollapsed: false })}
            >
              <SidebarExpandIcon />
            </button>
          </div>
        </div>
      ) : (
        <>
          <nav className="shrink-0 space-y-0.5 px-2 py-2" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const disabled = item.id === "repository" && !activeRepositoryId;
              const active =
                currentView === item.id ||
                (item.id === "dashboard" && currentView === "welcome");
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  data-tour={item.tour}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-1.5 text-start text-xs transition-colors",
                    active
                      ? "bg-[var(--color-selection)] font-medium text-[var(--color-text)]"
                      : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
                    disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
                  )}
                  onClick={() => {
                    if (disabled) return;
                    setView(item.id);
                  }}
                >
                  <span
                    className={cn(
                      "flex w-4 items-center justify-center",
                      active ? "text-[var(--color-accent)]" : "text-[var(--color-text-subtle)]",
                    )}
                    aria-hidden
                  >
                    <Icon className="size-[15px]" />
                  </span>
                  {t(item.labelKey)}
                </button>
              );
            })}
          </nav>

          <div className="mx-2 border-t border-[var(--color-border)]" />

          <div className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-2 pt-3">
            <div className="flex items-end justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)]">
                  {t("shell.library")}
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold tracking-tight text-[var(--color-text)]">
                  {t("shell.repositories")}
                  {repoCount > 0 ? (
                    <span className="ms-1.5 forge-mono text-[10px] font-normal text-[var(--color-neon)]">
                      {repoCount}
                    </span>
                  ) : null}
                </p>
              </div>
              <Dropdown
                label={t("shell.add")}
                trigger={
                  <span
                    data-tour="tour-add-repo"
                    className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-white shadow-[var(--shadow-sm)]"
                    style={{ background: "var(--gradient-brand)" }}
                  >
                    <span aria-hidden>+</span>
                    {t("shell.add")}
                  </span>
                }
                items={[
                  {
                    id: "register",
                    label: t("shell.openOneRepo"),
                    onSelect: () => openAddRepository("register"),
                  },
                  {
                    id: "discover",
                    label: t("shell.importManyRepos"),
                    onSelect: () => openAddRepository("discover"),
                  },
                  {
                    id: "clone",
                    label: t("shell.cloneFromUrl"),
                    onSelect: () => openAddRepository("clone"),
                  },
                  {
                    id: "init",
                    label: t("shell.startNewRepo"),
                    onSelect: () => openAddRepository("init"),
                  },
                ]}
              />
            </div>

            {hasRepos ? (
              <Input
                aria-label={t("shell.filterAria")}
                placeholder={t("shell.filterRepos")}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-8 border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-xs shadow-[var(--shadow-sm)]"
              />
            ) : null}

            {workspacesQuery.data && workspacesQuery.data.length > 1 ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/70 p-1.5">
                <p className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                  {t("shell.workspaces")}
                </p>
                <ul className="space-y-0.5">
                  {workspacesQuery.data.map((workspace) => (
                    <li key={workspace.id}>
                      <button
                        type="button"
                        className={cn(
                          "w-full truncate rounded-[var(--radius-sm)] px-2 py-1.5 text-start text-[11px] transition-colors",
                          workspace.id === workspaceId
                            ? "bg-[var(--color-selection)] font-medium text-[var(--color-text)]"
                            : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)]",
                        )}
                        onClick={() => {
                          setActiveWorkspaceId(workspace.id);
                          setView("dashboard");
                        }}
                      >
                        {workspace.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="gm-repo-rail min-h-0 flex-1" data-tour="tour-library">
              <div className="min-h-0 flex-1 overflow-auto forge-scroll p-2">
                {repositoriesQuery.isLoading || groupsQuery.isLoading ? (
                  <LoadingState label={t("shell.loadingLibrary")} />
                ) : filter && repositories.length === 0 ? (
                  <EmptyState compact title={t("shell.noMatches")} description={t("shell.noMatchesBody")} />
                ) : !hasRepos ? (
                  <div className="gm-repo-empty p-3">
                    <VorixMotionArt
                      variant="galaxy"
                      className="pointer-events-none absolute -end-2 -top-2 size-20 opacity-65"
                      title="Empty sky — awaiting repositories"
                    />
                    <div className="relative">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-neon)]">
                        {t("shell.startHere")}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold tracking-tight text-[var(--color-text)]">
                        {t("shell.libraryEmpty")}
                      </h3>
                      <p className="mt-1 text-[10px] text-[var(--color-text-subtle)]">
                        {t("shell.libraryEmptyHint")}
                      </p>
                      <VorixMotionArt
                        variant="constellation"
                        className="mt-2 h-8 w-full max-w-[12rem] opacity-75"
                        title="Repository constellation map"
                      />
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                        {t("shell.libraryEmptyBody")}
                      </p>

                      <div className="mt-3 space-y-1.5">
                        <button
                          type="button"
                          className="gm-repo-action"
                          onClick={() => openAddRepository("register")}
                        >
                          <span className="gm-repo-action-icon">
                            <OpenRepoActionIcon />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[var(--color-text)]">
                              {t("shell.openOneRepo")}
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              {t("shell.openOneHint")}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="gm-repo-action"
                          onClick={() => openAddRepository("discover")}
                        >
                          <span className="gm-repo-action-icon">
                            <ImportManyActionIcon />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[var(--color-text)]">
                              {t("shell.importManyRepos")}
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              {t("shell.importManyHint")}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="gm-repo-action"
                          onClick={() => openAddRepository("clone")}
                        >
                          <span className="gm-repo-action-icon">
                            <CloneActionIcon />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[var(--color-text)]">
                              {t("shell.cloneFromUrl")}
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              {t("shell.cloneHint")}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="gm-repo-action"
                          onClick={() => openAddRepository("init")}
                        >
                          <span className="gm-repo-action-icon">
                            <InitActionIcon />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-[var(--color-text)]">
                              {t("shell.startNewRepo")}
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              {t("shell.initHint")}
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <RepositoryFolderList
                    workspaceId={workspaceId}
                    repositories={libraryRepositories}
                    groups={libraryGroups}
                    activeRepositoryId={activeRepositoryId}
                    activeStatus={activeStatus}
                    onOpen={handleOpenRepository}
                    onUnregister={setUnregisterIds}
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={unregisterIds !== null}
        title={t("shell.removeTitle")}
        description={t("shell.libraryEmptyBody")}
        className="gm-remove-dialog max-w-md"
        onClose={() => {
          if (!unregisterBusy) setUnregisterIds(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={unregisterBusy}
              onClick={() => setUnregisterIds(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={unregisterBusy}
              onClick={() => {
                if (unregisterIds) void unregister(unregisterIds);
              }}
            >
              {unregisterCount > 1
                ? t("shell.removeMany", { count: unregisterCount })
                : t("shell.removeConfirm")}
            </Button>
          </>
        }
      >
        <div className="gm-remove-banner">
          <span className="gm-remove-banner-icon" aria-hidden>
            <MenuRemoveIcon />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--color-text)]">
              {unregisterCount > 1
                ? `${unregisterCount} repositories selected`
                : "This repository will leave your library"}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
              You can add them again anytime with Open, Import, or Clone.
            </p>
          </div>
        </div>

        <ul className="gm-remove-list" aria-label="Repositories to remove">
          {unregisterTargets.map((repo) => (
            <li key={repo.id} className="gm-remove-row">
              <span className="gm-remove-row-icon" aria-hidden>
                <RepoIcon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-[var(--color-text)]">
                  {repo.name}
                </span>
                {repo.path ? (
                  <span className="mt-0.5 block truncate forge-mono text-[10px] text-[var(--color-text-subtle)]">
                    {repo.path}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </Dialog>
    </aside>
  );
}
