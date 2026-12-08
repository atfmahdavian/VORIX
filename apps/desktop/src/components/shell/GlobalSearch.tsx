import { useMemo, useState } from "react";
import { Dialog, EmptyState, Input } from "@gitmanager/ui";
import { useRepositoriesQuery, useWorkspacesQuery } from "@/hooks/queries";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

/**
 * Scoped repository finder over registered workspace repositories.
 * Full-text commit/file indexing is deferred — this is not a global index.
 */
export function GlobalSearch() {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const openRepository = useUiStore((s) => s.openRepository);
  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const list = repositoriesQuery.data ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 20);
    return list
      .filter(
        (repo) =>
          repo.name.toLowerCase().includes(q) || repo.path.toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [repositoriesQuery.data, query]);

  return (
    <Dialog
      open={open}
      title="Find repositories"
      description="Search registered repositories in the current workspace. Commit and file indexing is not available yet."
      onClose={() => {
        setOpen(false);
        setQuery("");
      }}
    >
      <Input
        placeholder="Filter by name or path…"
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="mt-3 max-h-72 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] forge-scroll">
        {matches.length === 0 ? (
          <li>
            <EmptyState
              compact
              title="No repositories found"
              description="Register or clone a repository, then search again."
            />
          </li>
        ) : (
          matches.map((repo) => (
            <li key={repo.id} className="border-b border-[var(--color-border)] last:border-b-0">
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 px-3 py-2 text-start hover:bg-[var(--color-bg-subtle)]"
                onClick={() => {
                  void nativeApi.markRepositoryOpened(repo.id);
                  openRepository(repo.id);
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span className="text-sm text-[var(--color-text)]">{repo.name}</span>
                <span className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                  {repo.path}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </Dialog>
  );
}
