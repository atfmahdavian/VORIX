import { branding } from "@gitmanager/design-tokens";
import { Button, LoadingState } from "@gitmanager/ui";
import { cn } from "@gitmanager/ui";
import {
  useFavoriteRepositoriesQuery,
  useUpdateSettingsMutation,
  useSettingsQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { useUiStore, type AppView } from "@/stores/ui-store";

const navItems: { id: AppView; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "welcome", label: "Onboarding" },
  { id: "settings", label: "Settings" },
];

export function Sidebar() {
  const currentView = useUiStore((s) => s.currentView);
  const setView = useUiStore((s) => s.setView);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);

  const settingsQuery = useSettingsQuery();
  const workspacesQuery = useWorkspacesQuery();
  const favoritesQuery = useFavoriteRepositoriesQuery();
  const updateSettings = useUpdateSettingsMutation();

  const collapsed = settingsQuery.data?.sidebarCollapsed ?? false;

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-sidebar)] transition-[width] duration-[var(--motion-normal)] ease-[var(--motion-ease)]",
        collapsed ? "w-[var(--sidebar-collapsed-width)]" : "w-[var(--sidebar-width)]",
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-3 py-3">
        {!collapsed ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Workspace
            </p>
            <p className="mt-0.5 text-sm font-medium text-[var(--color-text)]">
              {branding.displayName}
            </p>
          </div>
        ) : (
          <span className="mx-auto font-mono text-xs text-[var(--color-accent)]">Fg</span>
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

      <nav className="flex flex-col gap-1 p-2" aria-label="Primary">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "rounded-[var(--radius-md)] px-3 py-2 text-left text-sm transition-colors",
              currentView === item.id
                ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]",
              collapsed && "px-2 text-center",
            )}
            onClick={() => setView(item.id)}
          >
            {collapsed ? item.label.slice(0, 1) : item.label}
          </button>
        ))}
      </nav>

      {!collapsed ? (
        <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
          <section className="mt-3">
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Workspaces
            </h2>
            {workspacesQuery.isLoading ? (
              <LoadingState label="Loading workspaces…" />
            ) : workspacesQuery.data && workspacesQuery.data.length > 0 ? (
              <ul className="space-y-1">
                {workspacesQuery.data.map((workspace) => {
                  const active = workspace.id === activeWorkspaceId;
                  return (
                    <li key={workspace.id}>
                      <button
                        type="button"
                        className={cn(
                          "w-full rounded-[var(--radius-md)] px-2.5 py-2 text-left text-sm transition-colors",
                          active
                            ? "bg-[var(--color-bg-elevated)] text-[var(--color-text)] shadow-[var(--shadow-sm)]"
                            : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)]",
                        )}
                        onClick={() => {
                          setActiveWorkspaceId(workspace.id);
                          setView("dashboard");
                        }}
                      >
                        <span className="block truncate font-medium">
                          {workspace.name}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-[var(--color-text-subtle)]">
                          {workspace.rootPath}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-subtle)]">
                No workspaces yet. Start from Onboarding.
              </p>
            )}
          </section>

          <section className="mt-5">
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Favorites
            </h2>
            {favoritesQuery.data && favoritesQuery.data.length > 0 ? (
              <ul className="space-y-1">
                {favoritesQuery.data.map((favorite) => (
                  <li
                    key={favorite.repositoryId}
                    className="truncate rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm text-[var(--color-text-muted)]"
                  >
                    {favorite.repository?.name ?? favorite.repositoryId}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--color-text-subtle)]">
                Star repositories from the dashboard.
              </p>
            )}
          </section>
        </div>
      ) : null}
    </aside>
  );
}
