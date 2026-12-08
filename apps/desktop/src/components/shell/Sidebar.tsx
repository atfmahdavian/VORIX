import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, Dialog, Dropdown, EmptyState, Input, LoadingState, cn } from "@gitmanager/ui";
import { RepositoryFolderList } from "@/components/shell/RepositoryFolderList";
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

const NAV_ITEMS: { id: AppView; label: string; mark: string }[] = [
  { id: "dashboard", label: "Home", mark: "⌂" },
  { id: "repository", label: "Changes", mark: "⌥" },
  { id: "settings", label: "Settings", mark: "⚙" },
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
                className="flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-[10px] font-semibold text-[var(--color-accent-contrast)]"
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
            className="flex size-7 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-[10px] font-semibold text-[var(--color-accent-contrast)]"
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

          <div className="flex items-center justify-between gap-2 px-3 pb-1 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Repositories
              {repoCount > 0 ? (
                <span className="ml-1.5 font-mono normal-case tracking-normal">
                  {repoCount}
                </span>
              ) : null}
            </p>
            <Dropdown
              label="Add"
              trigger={
                <span className="inline-flex h-6 items-center rounded-[var(--radius-sm)] px-1.5 text-[11px] font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent-muted)]">
                  + Add
                </span>
              }
              items={[
                {
                  id: "register",
                  label: "Open existing",
                  onSelect: () => openAddRepository("register"),
                },
                {
                  id: "clone",
                  label: "Clone",
                  onSelect: () => openAddRepository("clone"),
                },
                {
                  id: "init",
                  label: "Initialize",
                  onSelect: () => openAddRepository("init"),
                },
                {
                  id: "discover",
                  label: "Discover",
                  onSelect: () => openAddRepository("discover"),
                },
              ]}
            />
          </div>

          {hasRepos ? (
            <div className="px-2 pb-2">
              <Input
                aria-label="Filter repositories"
                placeholder="Filter…"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-7 border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-xs shadow-[var(--shadow-sm)]"
              />
            </div>
          ) : null}

          {workspacesQuery.data && workspacesQuery.data.length > 1 ? (
            <div className="px-2 pb-2">
              <p className="px-1 pb-1 text-[10px] font-medium text-[var(--color-text-subtle)]">
                Workspaces
              </p>
              <ul className="space-y-0.5">
                {workspacesQuery.data.map((workspace) => (
                  <li key={workspace.id}>
                    <button
                      type="button"
                      className={cn(
                        "w-full truncate rounded-[var(--radius-sm)] px-2 py-1 text-left text-[11px]",
                        workspace.id === workspaceId
                          ? "bg-[var(--color-bg-elevated)] text-[var(--color-text)]"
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

          <div className="min-h-0 flex-1 overflow-auto forge-scroll px-1.5 pb-3">
            {repositoriesQuery.isLoading || groupsQuery.isLoading ? (
              <LoadingState label="Loading…" />
            ) : filter && repositories.length === 0 ? (
              <EmptyState compact title="No matches" description="Try a different filter." />
            ) : !hasRepos ? (
              <div className="mx-1 mt-1 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)]/40 px-3 py-4">
                <p className="text-xs font-medium text-[var(--color-text)]">No repositories yet</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
                  Open a local repo, clone from a remote, or discover folders nearby.
                </p>
                <button
                  type="button"
                  className="mt-3 text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                  onClick={() => openAddRepository("register")}
                >
                  Open existing repository
                </button>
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
