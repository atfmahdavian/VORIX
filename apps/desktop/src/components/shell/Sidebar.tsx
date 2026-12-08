import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, Dialog, Dropdown, EmptyState, Input, LoadingState, cn } from "@gitmanager/ui";
import { HelixMotionArt } from "@/components/art/HelixMotionArt";
import { RepositoryFolderList } from "@/components/shell/RepositoryFolderList";
import {
  CloneActionIcon,
  ImportManyActionIcon,
  InitActionIcon,
  OpenRepoActionIcon,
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

const NAV_ITEMS: { id: AppView; label: string; mark: string; tour?: string }[] = [
  { id: "dashboard", label: "Home", mark: "⌂", tour: "tour-nav-home" },
  { id: "repository", label: "Changes", mark: "⌥", tour: "tour-nav-changes" },
  { id: "settings", label: "Settings", mark: "⚙", tour: "tour-nav-settings" },
];

export function Sidebar() {
  const currentView = useUiStore((s) => s.currentView);
  const setView = useUiStore((s) => s.setView);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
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
  const [unregisterId, setUnregisterId] = useState<string | null>(null);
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

  const workspaceName =
    workspacesQuery.data?.find((w) => w.id === workspaceId)?.name ?? branding.displayName;
  const repoCount = repositoriesQuery.data?.length ?? 0;
  const hasRepos = repoCount > 0 || (groupsQuery.data?.length ?? 0) > 0;

  const unregister = async (repositoryId: string) => {
    await nativeApi.unregisterRepository(repositoryId);
    await queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) });
    await queryClient.invalidateQueries({ queryKey: queryKeys.recent });
    await queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    if (activeRepositoryId === repositoryId) {
      useUiStore.getState().setActiveRepositoryId(null);
      setView("dashboard");
    }
    setUnregisterId(null);
  };

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-sidebar)] transition-[width] duration-[var(--motion-normal)] ease-[var(--motion-ease)]",
        collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 border-b border-[var(--color-border)] px-2.5",
          collapsed ? "justify-center py-2.5" : "h-11 justify-between",
        )}
      >
        {!collapsed ? (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[10px] font-semibold text-white"
                style={{ background: "var(--gradient-brand)" }}
                aria-hidden
              >
                H
              </span>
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
        ) : (
          <span
            className="flex size-7 items-center justify-center rounded-[var(--radius-sm)] text-[10px] font-semibold text-white"
            style={{ background: "var(--gradient-brand)" }}
            aria-hidden
          >
            H
          </span>
        )}
        {!collapsed ? (
          <button
            type="button"
            aria-label="Collapse sidebar"
            className="rounded-[var(--radius-sm)] px-1.5 py-1 text-xs text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]"
            onClick={() => updateSettings.mutate({ sidebarCollapsed: true })}
          >
            ‹
          </button>
        ) : null}
      </div>

      {collapsed ? (
        <div className="flex flex-1 flex-col items-center gap-1 px-1.5 py-2">
          <button
            type="button"
            aria-label="Expand sidebar"
            className="mb-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-subtle)]"
            onClick={() => updateSettings.mutate({ sidebarCollapsed: false })}
          >
            ›
          </button>
          {NAV_ITEMS.map((item) => {
            const disabled = item.id === "repository" && !activeRepositoryId;
            const active =
              currentView === item.id ||
              (item.id === "dashboard" && currentView === "welcome");
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                disabled={disabled}
                data-tour={item.tour}
                className={cn(
                  "flex size-8 items-center justify-center rounded-[var(--radius-md)] text-xs transition-colors",
                  active
                    ? "bg-[var(--color-selection)] text-[var(--color-accent)]"
                    : "text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
                  disabled && "cursor-not-allowed opacity-35 hover:bg-transparent",
                )}
                onClick={() => {
                  if (disabled) return;
                  setView(item.id);
                }}
              >
                {item.mark}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <nav className="shrink-0 space-y-0.5 px-2 py-2" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const disabled = item.id === "repository" && !activeRepositoryId;
              const active =
                currentView === item.id ||
                (item.id === "dashboard" && currentView === "welcome");
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  data-tour={item.tour}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-1.5 text-left text-xs transition-colors",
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
                  <span className="w-4 text-center text-[11px] text-[var(--color-text-subtle)]" aria-hidden>
                    {item.mark}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mx-2 border-t border-[var(--color-border)]" />

          <div className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-2 pt-3">
            <div className="flex items-end justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)]">
                  Library
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold tracking-tight text-[var(--color-text)]">
                  Repositories
                  {repoCount > 0 ? (
                    <span className="ml-1.5 forge-mono text-[10px] font-normal text-[var(--color-neon)]">
                      {repoCount}
                    </span>
                  ) : null}
                </p>
              </div>
              <Dropdown
                label="Add"
                trigger={
                  <span
                    data-tour="tour-add-repo"
                    className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-white shadow-[var(--shadow-sm)]"
                    style={{ background: "var(--gradient-brand)" }}
                  >
                    <span aria-hidden>+</span>
                    Add
                  </span>
                }
                items={[
                  {
                    id: "register",
                    label: "Open one repo",
                    onSelect: () => openAddRepository("register"),
                  },
                  {
                    id: "discover",
                    label: "Import many repos…",
                    onSelect: () => openAddRepository("discover"),
                  },
                  {
                    id: "clone",
                    label: "Clone from URL",
                    onSelect: () => openAddRepository("clone"),
                  },
                  {
                    id: "init",
                    label: "Start a new repo",
                    onSelect: () => openAddRepository("init"),
                  },
                ]}
              />
            </div>

            {hasRepos ? (
              <Input
                aria-label="Filter repositories"
                placeholder="Filter library…"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-8 border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-xs shadow-[var(--shadow-sm)]"
              />
            ) : null}

            {workspacesQuery.data && workspacesQuery.data.length > 1 ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/70 p-1.5">
                <p className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
                  Workspaces
                </p>
                <ul className="space-y-0.5">
                  {workspacesQuery.data.map((workspace) => (
                    <li key={workspace.id}>
                      <button
                        type="button"
                        className={cn(
                          "w-full truncate rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[11px] transition-colors",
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
                  <LoadingState label="Loading library…" />
                ) : filter && repositories.length === 0 ? (
                  <EmptyState compact title="No matches" description="Try a different filter." />
                ) : !hasRepos ? (
                  <div className="gm-repo-empty p-3">
                    <HelixMotionArt
                      variant="galaxy"
                      className="pointer-events-none absolute -right-2 -top-2 size-20 opacity-65"
                      title="Empty sky — awaiting repositories"
                    />
                    <div className="relative">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-neon)]">
                        Start here
                      </p>
                      <h3 className="mt-1 text-sm font-semibold tracking-tight text-[var(--color-text)]">
                        Your library is empty
                      </h3>
                      <p className="mt-1 text-[10px] text-[var(--color-text-subtle)]">
                        Map your first constellation of repos
                      </p>
                      <HelixMotionArt
                        variant="constellation"
                        className="mt-2 h-8 w-full max-w-[12rem] opacity-75"
                        title="Repository constellation map"
                      />
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                        Bring in a local Git project. Folders inside Helix are just for organizing —
                        they are not remotes.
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
                              Open one repo
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              Already on disk. Choose the repo folder itself (has `.git`).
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
                              Import many repos
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              Choose a parent folder (e.g. Projects). Helix finds every repo inside.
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
                              Clone from URL
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              Not on disk yet. Download from GitHub/GitLab (HTTPS/SSH).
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
                              Start a new repo
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-snug text-[var(--color-text-subtle)]">
                              Empty folder → run `git init` and add it to Helix.
                            </span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <RepositoryFolderList
                    workspaceId={workspaceId}
                    repositories={
                      filter
                        ? repositories.map((repo) => ({ ...repo, groupId: null }))
                        : repositories
                    }
                    groups={filter ? [] : (groupsQuery.data ?? [])}
                    activeRepositoryId={activeRepositoryId}
                    activeStatus={
                      statusQuery.data
                        ? {
                            branch: statusQuery.data.branch.head ?? null,
                            dirty: !isWorkingTreeClean(statusQuery.data),
                            ahead: statusQuery.data.branch.ahead,
                            behind: statusQuery.data.branch.behind,
                          }
                        : null
                    }
                    onOpen={(repositoryId) => {
                      void nativeApi.markRepositoryOpened(repositoryId);
                      openRepository(repositoryId);
                    }}
                    onUnregister={setUnregisterId}
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={unregisterId !== null}
        title="Remove repository?"
        description="Removes it from Helix only. Files on disk stay where they are."
        onClose={() => setUnregisterId(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setUnregisterId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (unregisterId) void unregister(unregisterId);
              }}
            >
              Remove
            </Button>
          </>
        }
      />
    </aside>
  );
}
