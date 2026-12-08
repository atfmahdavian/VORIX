import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, Dropdown, EmptyState, Input, LoadingState, cn } from "@gitmanager/ui";
import {
  queryKeys,
  useRepositoriesQuery,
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
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[var(--color-text)]">
              {workspacesQuery.data?.find((w) => w.id === workspaceId)?.name ??
                branding.displayName}
            </p>
            <p className="truncate text-[10px] text-[var(--color-text-subtle)]">
              Workspace
            </p>
          </div>
        ) : (
          <span className="mx-auto font-mono text-[10px] text-[var(--color-accent)]">
            Fg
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
        <div className="space-y-2 border-b border-[var(--color-border)] p-2.5">
          <div className="flex gap-1.5">
            <Button
              className="flex-1"
              size="sm"
              variant="secondary"
              onClick={() => openAddRepository("register")}
            >
              Add Repository
            </Button>
            <Dropdown
              label="More"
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
          <Input
            aria-label="Filter repositories"
            placeholder="Filter repositories…"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="h-8"
          />
        </div>
      ) : null}

      <nav className="flex flex-col gap-0.5 p-1.5" aria-label="Primary">
        {(
          [
            { id: "dashboard" as AppView, label: "Home" },
            { id: "repository" as AppView, label: "Working copy" },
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
                "rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs transition-colors",
                currentView === item.id
                  ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                  : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
                collapsed && "px-1 text-center",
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
            <p className="px-2 pb-1 text-[10px] font-medium text-[var(--color-text-subtle)]">
              Repositories
            </p>
            {repositoriesQuery.isLoading ? (
              <LoadingState label="Loading…" />
            ) : repositories.length === 0 ? (
              <EmptyState
                compact
                title={filter ? "No matches" : "No repositories"}
                description={
                  filter
                    ? "Try a different filter."
                    : "Use Add Repository to open, clone, init, or discover."
                }
              />
            ) : (
              <ul className="space-y-0.5">
                {repositories.map((repo) => {
                  const active = repo.id === activeRepositoryId;
                  const status =
                    active && statusQuery.data
                      ? {
                          branch: statusQuery.data.branch.head,
                          dirty: !isWorkingTreeClean(statusQuery.data),
                          ahead: statusQuery.data.branch.ahead,
                          behind: statusQuery.data.branch.behind,
                        }
                      : null;
                  return (
                    <li key={repo.id} className="group relative">
                      <button
                        type="button"
                        className={cn(
                          "w-full rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors",
                          active
                            ? "bg-[var(--color-bg-elevated)]"
                            : "hover:bg-[var(--color-bg-subtle)]",
                        )}
                        onClick={() => {
                          void nativeApi.markRepositoryOpened(repo.id);
                          openRepository(repo.id);
                        }}
                      >
                        <span className="block truncate text-xs font-medium text-[var(--color-text)]">
                          {repo.name}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 truncate forge-mono text-[10px] text-[var(--color-text-subtle)]">
                          {status?.branch ? (
                            <span>{status.branch}</span>
                          ) : (
                            <span className="truncate">{repo.path}</span>
                          )}
                          {status?.dirty ? (
                            <span className="text-[var(--color-warning)]">●</span>
                          ) : null}
                          {status && (status.ahead > 0 || status.behind > 0) ? (
                            <span>
                              {status.ahead}↑ {status.behind}↓
                            </span>
                          ) : null}
                        </span>
                      </button>
                      <div className="absolute right-1 top-1 opacity-0 group-hover:opacity-100">
                        <Dropdown
                          label="⋯"
                          items={[
                            {
                              id: "open",
                              label: "Open",
                              onSelect: () => openRepository(repo.id),
                            },
                            {
                              id: "unregister",
                              label: "Remove from Forge",
                              danger: true,
                              onSelect: () => setUnregisterId(repo.id),
                            },
                          ]}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {unregisterId ? (
        <div className="border-t border-[var(--color-border)] p-2.5">
          <p className="text-xs text-[var(--color-text-muted)]">
            Remove from Forge only. Files on disk are not deleted.
          </p>
          <div className="mt-2 flex gap-1.5">
            <Button size="sm" variant="secondary" onClick={() => setUnregisterId(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => void unregister(unregisterId)}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
