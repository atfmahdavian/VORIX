import { useMemo, useRef, useState, type DragEvent } from "react";
import type { Repository, RepositoryGroup } from "@gitmanager/shared-types";
import { Button, Dialog, Dropdown, Input, cn } from "@gitmanager/ui";
import { queryKeys } from "@/hooks/queries";
import {
  runBulkRemoteAction,
  summarizeBulkResults,
  type BulkRemoteAction,
} from "@/lib/bulk-remote";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useQueryClient } from "@tanstack/react-query";

type DragItem = { kind: "repository" | "group"; id: string };

export interface RepositoryFolderListProps {
  workspaceId: string | null;
  repositories: Repository[];
  groups: RepositoryGroup[];
  activeRepositoryId: string | null;
  activeStatus: { branch: string | null; dirty: boolean; ahead: number; behind: number } | null;
  onOpen: (repositoryId: string) => void;
  onUnregister: (repositoryId: string) => void;
}

export function RepositoryFolderList({
  workspaceId,
  repositories,
  groups,
  activeRepositoryId,
  activeStatus,
  onOpen,
  onUnregister,
}: RepositoryFolderListProps) {
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);
  const dragItemRef = useRef<DragItem | null>(null);
  const dragMovedRef = useRef(false);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [folderDialog, setFolderDialog] = useState<
    | { mode: "create"; parentId: string | null }
    | { mode: "rename"; groupId: string; name: string }
    | null
  >(null);
  const [folderName, setFolderName] = useState("");
  const [deleteGroupId, setDeleteGroupId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const byParent = useMemo(() => {
    const map = new Map<string | null, RepositoryGroup[]>();
    for (const group of groups) {
      const key = group.parentGroupId ?? null;
      const list = map.get(key) ?? [];
      list.push(group);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    }
    return map;
  }, [groups]);

  const reposByGroup = useMemo(() => {
    const map = new Map<string | null, Repository[]>();
    for (const repo of repositories) {
      const key = repo.groupId ?? null;
      const list = map.get(key) ?? [];
      list.push(repo);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return map;
  }, [repositories]);

  const reposInGroupTree = (groupId: string): Repository[] => {
    const direct = reposByGroup.get(groupId) ?? [];
    const nested = (byParent.get(groupId) ?? []).flatMap((child) =>
      reposInGroupTree(child.id),
    );
    return [...direct, ...nested];
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.repositoryGroups(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) }),
    ]);
  };

  const fail = (err: unknown, title: string) => {
    const details =
      err instanceof InvokeError
        ? (err.appError.details ?? err.message)
        : err instanceof Error
          ? err.message
          : title;
    showFeedback("error", title, details);
  };

  const readDrag = (event: DragEvent): DragItem | null => {
    if (dragItemRef.current) return dragItemRef.current;
    const raw = event.dataTransfer.getData("text/plain");
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as DragItem;
      if (parsed?.kind === "repository" || parsed?.kind === "group") return parsed;
    } catch {
      return null;
    }
    return null;
  };

  const startDrag = (event: DragEvent, item: DragItem) => {
    dragMovedRef.current = false;
    dragItemRef.current = item;
    event.dataTransfer.setData("text/plain", JSON.stringify(item));
    event.dataTransfer.effectAllowed = "move";
  };

  const clearDrag = () => {
    dragItemRef.current = null;
    setDropTarget(null);
  };

  const acceptDrop = (event: DragEvent, targetId: string | null) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setDropTarget(targetId === null ? "root" : targetId);
  };

  const dropOn = async (parentId: string | null, event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const item = readDrag(event);
    clearDrag();
    if (!workspaceId || !item) return;
    if (item.kind === "group" && item.id === parentId) return;

    setBusy(true);
    try {
      if (item.kind === "repository") {
        const repo = repositories.find((entry) => entry.id === item.id);
        if ((repo?.groupId ?? null) === parentId) return;
        await nativeApi.assignRepositoryGroup(item.id, parentId);
      } else {
        const group = groups.find((entry) => entry.id === item.id);
        if ((group?.parentGroupId ?? null) === parentId) return;
        await nativeApi.moveRepositoryGroup(item.id, parentId);
      }
      await refresh();
      showFeedback("success", "Moved");
    } catch (err) {
      fail(err, "Could not move");
    } finally {
      setBusy(false);
    }
  };

  const saveFolder = async () => {
    if (!workspaceId || !folderDialog) return;
    const name = folderName.trim();
    if (!name) return;
    setBusy(true);
    try {
      if (folderDialog.mode === "create") {
        await nativeApi.createRepositoryGroup(workspaceId, name, folderDialog.parentId);
      } else {
        await nativeApi.renameRepositoryGroup(folderDialog.groupId, name);
      }
      setFolderDialog(null);
      setFolderName("");
      await refresh();
    } catch (err) {
      fail(
        err,
        folderDialog.mode === "create" ? "Could not create folder" : "Could not rename folder",
      );
    } finally {
      setBusy(false);
    }
  };

  const removeFolder = async () => {
    if (!deleteGroupId) return;
    setBusy(true);
    try {
      await nativeApi.deleteRepositoryGroup(deleteGroupId);
      setDeleteGroupId(null);
      await refresh();
    } catch (err) {
      fail(err, "Could not delete folder");
    } finally {
      setBusy(false);
    }
  };

  const toggleSelected = (repositoryId: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(repositoryId)) next.delete(repositoryId);
      else next.add(repositoryId);
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(repositories.map((repo) => repo.id)));
  };

  const clearSelection = () => setSelected(new Set());

  const targetsForBulk = (scope: "selected" | "all" | string) => {
    if (scope === "selected") {
      return repositories.filter((repo) => selected.has(repo.id));
    }
    if (scope === "all") {
      return repositories;
    }
    return reposInGroupTree(scope);
  };

  const runBulk = async (action: BulkRemoteAction, scope: "selected" | "all" | string) => {
    const targets = targetsForBulk(scope).map((repo) => ({
      id: repo.id,
      name: repo.name,
    }));
    if (targets.length === 0) {
      showFeedback(
        "info",
        scope === "selected" ? "No repositories selected" : "No repositories to run",
      );
      return;
    }
    if (bulkBusy || busy) return;
    setBulkBusy(true);
    const label =
      action === "fetch" ? "Fetching" : action === "pull" ? "Pulling" : "Pushing";
    showFeedback("info", `${label}…`, `0/${targets.length}`);
    try {
      const results = await runBulkRemoteAction(action, targets, (done, total, name) => {
        if (done < total) {
          showFeedback("info", `${label}…`, `${done}/${total} · ${name}`);
        }
      });
      const summary = summarizeBulkResults(action, results);
      showFeedback(summary.tone, summary.title, summary.detail);
      await Promise.all(
        results
          .filter((result) => result.ok)
          .map((result) =>
            queryClient.invalidateQueries({
              queryKey: queryKeys.repositoryStatus(result.repositoryId),
            }),
          ),
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const childCount = (groupId: string) =>
    (byParent.get(groupId) ?? []).length + (reposByGroup.get(groupId) ?? []).length;

  const renderRepos = (groupId: string | null) =>
    (reposByGroup.get(groupId) ?? []).map((repo) => (
      <RepoRow
        key={repo.id}
        repo={repo}
        active={repo.id === activeRepositoryId}
        selected={selected.has(repo.id)}
        status={repo.id === activeRepositoryId ? activeStatus : null}
        onToggleSelect={() => toggleSelected(repo.id)}
        onOpen={() => {
          if (dragMovedRef.current) {
            dragMovedRef.current = false;
            return;
          }
          onOpen(repo.id);
        }}
        onUnregister={() => onUnregister(repo.id)}
        onDragStart={(event) => startDrag(event, { kind: "repository", id: repo.id })}
        onDragEnd={clearDrag}
        onDragMove={() => {
          dragMovedRef.current = true;
        }}
      />
    ));

  const renderFolders = (parentId: string | null) =>
    (byParent.get(parentId) ?? []).map((group) => {
      const isCollapsed = collapsed[group.id] === true;
      const highlighted = dropTarget === group.id;
      const count = childCount(group.id);
      return (
        <li key={group.id}>
          <div
            className={cn(
              "group flex h-7 items-center gap-0.5 rounded-[var(--radius-sm)] pr-0.5",
              highlighted && "bg-[var(--color-selection)] ring-1 ring-[var(--color-accent)]",
            )}
            draggable
            onDragStart={(event) => startDrag(event, { kind: "group", id: group.id })}
            onDragEnd={clearDrag}
            onDragOver={(event) => acceptDrop(event, group.id)}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                setDropTarget((current) => (current === group.id ? null : current));
              }
            }}
            onDrop={(event) => void dropOn(group.id, event)}
          >
            <button
              type="button"
              className="flex size-5 shrink-0 items-center justify-center text-[10px] text-[var(--color-text-subtle)]"
              aria-label={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
              aria-expanded={!isCollapsed}
              onClick={() =>
                setCollapsed((current) => ({ ...current, [group.id]: !isCollapsed }))
              }
            >
              {isCollapsed ? "▸" : "▾"}
            </button>
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
              onClick={() =>
                setCollapsed((current) => ({ ...current, [group.id]: !isCollapsed }))
              }
            >
              <FolderMark open={!isCollapsed} />
              <span className="truncate text-xs font-medium text-[var(--color-text)]">
                {group.name}
              </span>
              <span className="forge-mono text-[10px] text-[var(--color-text-subtle)]">
                {count}
              </span>
            </button>
            <Dropdown
              label="⋯"
              className="opacity-0 group-hover:opacity-100 focus-within:opacity-100"
              items={[
                {
                  id: "fetch",
                  label: "Fetch in folder",
                  onSelect: () => void runBulk("fetch", group.id),
                },
                {
                  id: "pull",
                  label: "Pull in folder",
                  onSelect: () => void runBulk("pull", group.id),
                },
                {
                  id: "push",
                  label: "Push in folder",
                  onSelect: () => void runBulk("push", group.id),
                },
                {
                  id: "sub",
                  label: "New subfolder",
                  onSelect: () => {
                    setFolderName("");
                    setFolderDialog({ mode: "create", parentId: group.id });
                    setCollapsed((current) => ({ ...current, [group.id]: false }));
                  },
                },
                {
                  id: "rename",
                  label: "Rename",
                  onSelect: () => {
                    setFolderName(group.name);
                    setFolderDialog({
                      mode: "rename",
                      groupId: group.id,
                      name: group.name,
                    });
                  },
                },
                {
                  id: "delete",
                  label: "Delete folder",
                  danger: true,
                  onSelect: () => setDeleteGroupId(group.id),
                },
              ]}
            />
          </div>
          {isCollapsed ? null : (
            <ul
              className="min-h-2"
              onDragOver={(event) => acceptDrop(event, group.id)}
              onDrop={(event) => void dropOn(group.id, event)}
            >
              {renderFolders(group.id)}
              {renderRepos(group.id)}
            </ul>
          )}
        </li>
      );
    });

  const selectedCount = selected.size;
  const hasRepos = repositories.length > 0;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between px-2">
        <p className="text-[10px] font-medium text-[var(--color-text-subtle)]">Repositories</p>
        <Button
          size="sm"
          variant="ghost"
          disabled={!workspaceId || busy}
          onClick={() => {
            setFolderName("");
            setFolderDialog({ mode: "create", parentId: null });
          }}
        >
          New folder
        </Button>
      </div>

      {hasRepos ? (
        <div className="mb-2 space-y-1.5 px-1.5">
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("fetch", selectedCount > 0 ? "selected" : "all")}
            >
              Fetch {selectedCount > 0 ? selectedCount : "all"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("pull", selectedCount > 0 ? "selected" : "all")}
            >
              Pull {selectedCount > 0 ? selectedCount : "all"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("push", selectedCount > 0 ? "selected" : "all")}
            >
              Push {selectedCount > 0 ? selectedCount : "all"}
            </Button>
          </div>
          <div className="flex items-center gap-2 px-0.5 text-[10px] text-[var(--color-text-subtle)]">
            {selectedCount > 0 ? (
              <>
                <span>{selectedCount} selected</span>
                <button
                  type="button"
                  className="text-[var(--color-accent)] hover:underline"
                  onClick={clearSelection}
                >
                  Clear
                </button>
              </>
            ) : (
              <button
                type="button"
                className="text-[var(--color-accent)] hover:underline"
                onClick={selectAll}
              >
                Select all
              </button>
            )}
            <span className="text-[var(--color-text-subtle)]">· drop onto a folder to move</span>
          </div>
        </div>
      ) : null}

      {repositories.length === 0 && groups.length === 0 ? (
        <p className="px-2 py-2 text-xs leading-5 text-[var(--color-text-subtle)]">
          Nothing here yet.
        </p>
      ) : (
        <ul
          className={cn(
            "forge-tree min-h-8 rounded-[var(--radius-sm)] p-0.5",
            dropTarget === "root" && "bg-[var(--color-selection)]",
          )}
          onDragOver={(event) => acceptDrop(event, null)}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              setDropTarget((current) => (current === "root" ? null : current));
            }
          }}
          onDrop={(event) => void dropOn(null, event)}
        >
          {renderFolders(null)}
          {renderRepos(null)}
        </ul>
      )}

      <Dialog
        open={folderDialog !== null}
        title={folderDialog?.mode === "rename" ? "Rename folder" : "New folder"}
        onClose={() => setFolderDialog(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFolderDialog(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={() => void saveFolder()}>
              Save
            </Button>
          </>
        }
      >
        <Input
          autoFocus
          label="Name"
          value={folderName}
          onChange={(event) => setFolderName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void saveFolder();
          }}
        />
      </Dialog>

      <Dialog
        open={deleteGroupId !== null}
        title="Delete folder?"
        description="Nested folders and repositories move to the parent folder. Nothing is deleted from disk."
        onClose={() => setDeleteGroupId(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteGroupId(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void removeFolder()}>
              Delete folder
            </Button>
          </>
        }
      />
    </div>
  );
}

function FolderMark({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="12"
      viewBox="0 0 14 12"
      aria-hidden
      className={open ? "text-[var(--color-accent)]" : "text-[var(--color-text-subtle)]"}
    >
      <path
        fill="currentColor"
        d={
          open
            ? "M1 2.2A1.2 1.2 0 0 1 2.2 1h3l1.2 1.3H12a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V2.2Z"
            : "M1 2.2A1.2 1.2 0 0 1 2.2 1h3l1.2 1.3H12a1 1 0 0 1 1 1V4H1V2.2Zm0 2.8h12v5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V5Z"
        }
      />
    </svg>
  );
}

function RepoRow({
  repo,
  active,
  selected,
  status,
  onToggleSelect,
  onOpen,
  onUnregister,
  onDragStart,
  onDragEnd,
  onDragMove,
}: {
  repo: Repository;
  active: boolean;
  selected: boolean;
  status: RepositoryFolderListProps["activeStatus"];
  onToggleSelect: () => void;
  onOpen: () => void;
  onUnregister: () => void;
  onDragStart: (event: DragEvent) => void;
  onDragEnd: () => void;
  onDragMove: () => void;
}) {
  return (
    <li className="group relative">
      <div
        draggable
        title={repo.path}
        className={cn(
          "flex w-full cursor-grab items-center gap-1 rounded-[var(--radius-sm)] py-1 pl-1.5 pr-6 text-left transition-colors active:cursor-grabbing",
          active
            ? "bg-[var(--color-selection)] shadow-[inset_2px_0_0_var(--color-accent)]"
            : selected
              ? "bg-[var(--color-bg-subtle)]"
              : "hover:bg-[var(--color-bg-subtle)]",
        )}
        onDragStart={onDragStart}
        onDrag={onDragMove}
        onDragEnd={onDragEnd}
      >
        <input
          type="checkbox"
          className="size-3.5 shrink-0 accent-[var(--color-accent)]"
          checked={selected}
          aria-label={`Select ${repo.name}`}
          onChange={onToggleSelect}
          onClick={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
        />
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={onOpen}
        >
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                status?.dirty
                  ? "bg-[var(--color-warning)]"
                  : "bg-[var(--color-border-strong)]",
              )}
              aria-hidden
            />
            <span className="truncate text-xs text-[var(--color-text)]">{repo.name}</span>
          </span>
          {status?.branch ? (
            <span className="mt-0.5 block truncate pl-3 forge-mono text-[10px] text-[var(--color-text-subtle)]">
              {status.branch}
              {status.ahead > 0 || status.behind > 0
                ? `  ${status.ahead}↑ ${status.behind}↓`
                : ""}
              {status.dirty ? "  · changes" : ""}
            </span>
          ) : null}
        </button>
      </div>
      <div className="absolute right-1 top-1 opacity-0 group-hover:opacity-100">
        <Dropdown
          label="⋯"
          items={[
            { id: "open", label: "Open", onSelect: onOpen },
            {
              id: "unregister",
              label: "Remove from GitManager",
              danger: true,
              onSelect: onUnregister,
            },
          ]}
        />
      </div>
    </li>
  );
}
