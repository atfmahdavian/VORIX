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
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-2.5 py-2">
        {!collapsed ? (
          <p className="min-w-0 truncate text-xs font-medium text-[var(--color-text)]">
            {workspacesQuery.data?.find((w) => w.id === workspaceId)?.name ??
              branding.displayName}
          </p>
        ) : (
          <span className="mx-auto text-[10px] font-medium text-[var(--color-text-subtle)]">
            Gm
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => updateSettings.mutate({ sidebarCollapsed: !collapsed })}
        >
          {collapsed ? "›" : "‹"}
        </Button>
      </div>

      {!collapsed ? (
        <div className="space-y-2 px-2 py-2">
          <Dropdown
            label="Add repository"
            className="w-full"
            trigger={
              <span className="flex h-8 w-full items-center gap-2 rounded-[var(--radius-md)] px-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-bg-subtle)]">
                <span className="text-[var(--color-accent)]" aria-hidden>
                  +
                </span>
                Add repository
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
          <Input
            aria-label="Filter repositories"
            placeholder="Filter repositories…"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="h-8 border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-sm)]"
          />
        </div>
      ) : null}

      {!collapsed ? (
        <div className="min-h-0 flex-1 overflow-auto forge-scroll px-1.5 pb-2">
          {workspacesQuery.data && workspacesQuery.data.length > 1 ? (
            <section className="mb-2 mt-1">
              <p className="px-2 pb-1 text-[10px] font-medium text-[var(--color-text-subtle)]">
                Workspaces
              </p>
              <ul className="space-y-0.5">
                {workspacesQuery.data.map((workspace) => (
                  <li key={workspace.id}>
                    <button
                      type="button"
                      className={cn(
                        "w-full truncate rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-xs",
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
            </section>
          ) : null}

          <section className="mt-1">
            {repositoriesQuery.isLoading || groupsQuery.isLoading ? (
              <LoadingState label="Loading…" />
            ) : filter && repositories.length === 0 ? (
              <EmptyState compact title="No matches" description="Try a different filter." />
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
          </section>
        </div>
      ) : null}

      <nav
        className={cn(
          "mt-auto flex shrink-0 border-t border-[var(--color-border)] p-1.5",
          collapsed ? "flex-col gap-0.5" : "gap-1",
        )}
        aria-label="Primary"
      >
        {(
          [
            { id: "dashboard" as AppView, label: "Home" },
            { id: "repository" as AppView, label: "Changes" },
            { id: "settings" as AppView, label: "Settings" },
          ] as const
        ).map((item) => {
          const disabled = item.id === "repository" && !activeRepositoryId;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              className={cn(
                "min-w-0 flex-1 truncate rounded-[var(--radius-sm)] px-1.5 py-1 text-center text-[11px] transition-colors",
                currentView === item.id
                  ? "bg-[var(--color-selection)] font-medium text-[var(--color-text)]"
                  : "text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
                disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
              )}
              onClick={() => {
                if (disabled) return;
                setView(item.id);
              }}
            >
              {collapsed ? item.label.slice(0, 1) : item.label}
            </button>
          );
        })}
      </nav>

      <Dialog
        open={unregisterId !== null}
        title="Remove repository?"
        description="Removes it from GitManager only. Files on disk stay where they are."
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
