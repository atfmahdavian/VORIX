import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { Repository, RepositoryGroup } from "@gitmanager/shared-types";
import { Button, Dialog, Dropdown, Input, cn } from "@gitmanager/ui";
import { queryKeys, useLibrarySyncStatuses } from "@/hooks/queries";
import {
  runBulkRemoteAction,
  summarizeBulkResults,
  type BulkRemoteAction,
  type BulkRemoteResult,
} from "@/lib/bulk-remote";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BranchIcon,
  ChevronIcon,
  FolderIcon,
  GripIcon,
  MenuFetchIcon,
  MenuMoveHereIcon,
  MenuMoveIcon,
  MenuOpenIcon,
  MenuPullIcon,
  MenuPushIcon,
  MenuRemoveIcon,
  MenuRenameIcon,
  MenuSubfolderIcon,
  PlusFolderIcon,
  RepoIcon,
  TreeHeaderIcon,
} from "./TreeIcons";

type DragItem = { kind: "repository" | "group"; id: string; label: string };

type PointerDragState = {
  item: DragItem;
  x: number;
  y: number;
  active: boolean;
  originX: number;
  originY: number;
};

const DROP_ATTR = "data-gm-drop";

function readDropTarget(clientX: number, clientY: number): string | null {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return null;
  const node = el.closest(`[${DROP_ATTR}]`);
  if (!node) return null;
  const value = node.getAttribute(DROP_ATTR);
  if (value === null) return null;
  return value === "root" ? "root" : value;
}

export interface RepositoryFolderListProps {
  workspaceId: string | null;
  repositories: Repository[];
  groups: RepositoryGroup[];
  activeRepositoryId: string | null;
  activeStatus: {
    branch: string | null;
    dirty: boolean;
    ahead: number;
    behind: number;
    conflicted?: number;
  } | null;
  onOpen: (repositoryId: string) => void;
  /** One or more repositories to remove from VORIX (confirm handled by parent). */
  onUnregister: (repositoryIds: string[]) => void;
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
  const dragRef = useRef<PointerDragState | null>(null);
  const suppressClickRef = useRef(false);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [pointerDrag, setPointerDrag] = useState<PointerDragState | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [folderDialog, setFolderDialog] = useState<
    | { mode: "create"; parentId: string | null }
    | { mode: "rename"; groupId: string; name: string }
    | null
  >(null);
  const [folderName, setFolderName] = useState("");
  const [deleteGroupId, setDeleteGroupId] = useState<string | null>(null);
  const [moveDialog, setMoveDialog] = useState<{
    repositoryIds: string[];
    targetId: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [stashPrompt, setStashPrompt] = useState<{
    results: BulkRemoteResult[];
    scope: "selected" | "all" | string;
  } | null>(null);

  const repoIds = useMemo(() => repositories.map((repo) => repo.id), [repositories]);
  const { byId: syncById, behindCount } = useLibrarySyncStatuses(repoIds);

  // Drop selection entries that no longer exist (e.g. after bulk remove).
  useEffect(() => {
    const ids = new Set(repositories.map((repo) => repo.id));
    setSelected((current) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of current) {
        if (ids.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : current;
    });
  }, [repositories]);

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

  const folderOptions = useMemo(() => {
    const options: { id: string | null; label: string; depth: number }[] = [
      { id: null, label: "Library root", depth: 0 },
    ];
    const walk = (parentId: string | null, depth: number) => {
      for (const group of byParent.get(parentId) ?? []) {
        options.push({
          id: group.id,
          label: group.name,
          depth,
        });
        walk(group.id, depth + 1);
      }
    };
    walk(null, 0);
    return options;
  }, [byParent]);

  const moveTargets = useMemo(() => {
    if (!moveDialog) return [];
    const byId = new Map(repositories.map((repo) => [repo.id, repo]));
    return moveDialog.repositoryIds.map((id) => {
      const repo = byId.get(id);
      return {
        id,
        name: repo?.name ?? "Repository",
        path: repo?.path ?? null,
      };
    });
  }, [moveDialog, repositories]);

  const reposInGroupTree = (groupId: string): Repository[] => {
    const direct = reposByGroup.get(groupId) ?? [];
    const nested = (byParent.get(groupId) ?? []).flatMap((child) =>
      reposInGroupTree(child.id),
    );
    return [...direct, ...nested];
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.repositoryGroups(workspaceId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.repositories(workspaceId),
      }),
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

  const moveItems = async (
    repositoryIds: string[],
    movingGroupId: string | null,
    parentId: string | null,
  ) => {
    if (!workspaceId) {
      showFeedback("error", "No workspace", "Create or open a workspace first.");
      return;
    }
    setBusy(true);
    try {
      if (movingGroupId) {
        if (movingGroupId === parentId) return;
        const group = groups.find((entry) => entry.id === movingGroupId);
        if ((group?.parentGroupId ?? null) !== parentId) {
          await nativeApi.moveRepositoryGroup(movingGroupId, parentId);
        }
      }
      for (const repositoryId of repositoryIds) {
        const repo = repositories.find((entry) => entry.id === repositoryId);
        if ((repo?.groupId ?? null) === parentId) continue;
        await nativeApi.assignRepositoryGroup(repositoryId, parentId);
      }
      await refresh();
      const folderLabel =
        parentId === null
          ? "library root"
          : groups.find((g) => g.id === parentId)?.name ?? "folder";
      const movedCount = repositoryIds.length;
      showFeedback(
        "success",
        movedCount > 1 ? `Moved ${movedCount} repositories` : "Repository moved",
        `To ${folderLabel}`,
      );
      setMoveDialog(null);
      setSelected(new Set());
    } catch (err) {
      fail(err, "Could not move");
    } finally {
      setBusy(false);
    }
  };

  const moveItemsRef = useRef(moveItems);
  moveItemsRef.current = moveItems;

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const dx = event.clientX - current.originX;
      const dy = event.clientY - current.originY;
      const active = current.active || Math.hypot(dx, dy) >= 5;
      if (!active) return;
      if (!current.active) {
        suppressClickRef.current = true;
      }
      const next: PointerDragState = {
        ...current,
        active: true,
        x: event.clientX,
        y: event.clientY,
      };
      dragRef.current = next;
      setPointerDrag(next);
      setDropTarget(readDropTarget(event.clientX, event.clientY));
    };

    const onUp = (event: PointerEvent) => {
      const current = dragRef.current;
      dragRef.current = null;
      setPointerDrag(null);
      setDropTarget(null);
      if (!current?.active) return;

      const raw = readDropTarget(event.clientX, event.clientY);
      const parentId = raw === null || raw === "root" ? null : raw;
      if (current.item.kind === "group" && current.item.id === parentId) return;
      void moveItemsRef.current(
        current.item.kind === "repository" ? [current.item.id] : [],
        current.item.kind === "group" ? current.item.id : null,
        parentId,
      );
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const beginPointerDrag = (
    event: ReactPointerEvent,
    item: DragItem,
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    // Keep pending drag in a ref only — avoid re-rendering the whole tree on press.
    dragRef.current = {
      item,
      x: event.clientX,
      y: event.clientY,
      active: false,
      originX: event.clientX,
      originY: event.clientY,
    };
  };

  const saveFolder = async () => {
    if (!workspaceId || !folderDialog) {
      showFeedback("error", "No workspace", "Create or open a workspace first.");
      return;
    }
    const name = folderName.trim();
    if (!name) {
      showFeedback("error", "Name required", "Enter a folder name.");
      return;
    }
    setBusy(true);
    try {
      if (folderDialog.mode === "create") {
        await nativeApi.createRepositoryGroup(workspaceId, name, folderDialog.parentId);
        showFeedback("success", "Folder created", name);
      } else {
        await nativeApi.renameRepositoryGroup(folderDialog.groupId, name);
        showFeedback("success", "Folder renamed", name);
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
      showFeedback("success", "Folder deleted");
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

  const selectAll = () => setSelected(new Set(repositories.map((repo) => repo.id)));
  const clearSelection = () => setSelected(new Set());

  const allSelected =
    repositories.length > 0 && repositories.every((repo) => selected.has(repo.id));
  const someSelected = selected.size > 0 && !allSelected;

  const toggleSelectAll = () => {
    setSelectMode(true);
    if (allSelected) clearSelection();
    else selectAll();
  };

  const selectFolderRepos = (groupId: string) => {
    const ids = reposInGroupTree(groupId).map((repo) => repo.id);
    if (ids.length === 0) {
      showFeedback("info", "No repositories in this folder");
      return;
    }
    setSelected((current) => {
      const next = new Set(current);
      const allInFolder = ids.every((id) => next.has(id));
      if (allInFolder) {
        for (const id of ids) next.delete(id);
      } else {
        for (const id of ids) next.add(id);
      }
      return next;
    });
  };

  const openMoveDialog = (repositoryIds: string[]) => {
    if (repositoryIds.length === 0) {
      showFeedback("info", "Select repositories first");
      return;
    }
    const first = repositories.find((repo) => repo.id === repositoryIds[0]);
    setMoveDialog({
      repositoryIds,
      targetId: first?.groupId ?? null,
    });
  };

  const targetsForBulk = (scope: "selected" | "all" | string) => {
    if (scope === "selected") {
      return repositories.filter((repo) => selected.has(repo.id));
    }
    if (scope === "all") return repositories;
    return reposInGroupTree(scope);
  };

  const refreshStatuses = async (ids: string[]) => {
    await Promise.all(
      ids.map((repositoryId) =>
        queryClient.invalidateQueries({
          queryKey: queryKeys.repositoryStatus(repositoryId),
        }),
      ),
    );
  };

  const runForTargets = async (
    action: BulkRemoteAction,
    targets: { id: string; name: string }[],
    options?: { stashAndPull?: boolean; emptyMessage?: string; stashScope?: string },
  ) => {
    if (targets.length === 0) {
      showFeedback("info", options?.emptyMessage ?? "No repositories to run");
      return;
    }
    if (bulkBusy || busy) return;
    setBulkBusy(true);
    const label =
      action === "fetch"
        ? "Fetching"
        : action === "pull"
          ? options?.stashAndPull
            ? "Stashing & pulling"
            : "Pulling"
          : "Pushing";
    showFeedback("info", `${label}…`, `0/${targets.length}`);
    try {
      const results = await runBulkRemoteAction(
        action,
        targets,
        (done, total, name) => {
          if (done < total) {
            showFeedback("info", `${label}…`, `${done}/${total} · ${name}`);
          }
        },
        options,
      );
      const needsStash = results.filter((result) => result.needsStash);
      if (action === "pull" && !options?.stashAndPull && needsStash.length > 0) {
        setStashPrompt({
          results: needsStash,
          scope: options?.stashScope ?? targets.map((t) => t.id).join(","),
        });
      }
      const summary = summarizeBulkResults(action, results);
      showFeedback(summary.tone, summary.title, summary.detail);
      await refreshStatuses(targets.map((repo) => repo.id));
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulk = async (
    action: BulkRemoteAction,
    scope: "selected" | "all" | string,
    options?: { stashAndPull?: boolean },
  ) => {
    const targets = targetsForBulk(scope).map((repo) => ({
      id: repo.id,
      name: repo.name,
    }));
    await runForTargets(action, targets, {
      ...options,
      emptyMessage:
        scope === "selected" ? "No repositories selected" : "No repositories to run",
      stashScope: scope,
    });
  };

  const runRepoRemote = (action: BulkRemoteAction, repo: Repository) => {
    void runForTargets(
      action,
      [{ id: repo.id, name: repo.name }],
      { stashScope: `repo:${repo.id}` },
    );
  };

  const childCount = (groupId: string) =>
    (byParent.get(groupId) ?? []).length + (reposByGroup.get(groupId) ?? []).length;

  const draggingId = pointerDrag?.active ? pointerDrag.item.id : null;

  const renderRepos = (groupId: string | null) =>
    (reposByGroup.get(groupId) ?? []).map((repo) => (
      <RepoRow
        key={repo.id}
        repo={repo}
        active={repo.id === activeRepositoryId}
        selected={selected.has(repo.id)}
        showCheckbox={showSelectionChrome}
        dragging={draggingId === repo.id}
        status={
          syncById[repo.id] ??
          (repo.id === activeRepositoryId ? activeStatus : null)
        }
        onToggleSelect={() => toggleSelected(repo.id)}
        onOpen={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          onOpen(repo.id);
        }}
        onMove={() => openMoveDialog([repo.id])}
        onFetch={() => runRepoRemote("fetch", repo)}
        onPull={() => runRepoRemote("pull", repo)}
        onPush={() => runRepoRemote("push", repo)}
        onOpenInSystem={(action) =>
          void (async () => {
            try {
              await nativeApi.openRepositoryInSystem(repo.id, action);
              showFeedback(
                "success",
                action === "reveal"
                  ? "Opened in Finder"
                  : action === "terminal"
                    ? "Opened in Terminal"
                    : "Opened in editor",
              );
            } catch (err) {
              const details =
                err instanceof InvokeError
                  ? (err.appError.details ?? err.message)
                  : err instanceof Error
                    ? err.message
                    : "Open failed.";
              showFeedback("error", "Could not open", details);
            }
          })()
        }
        onUnregister={() => onUnregister([repo.id])}
        onPointerDragStart={(event) =>
          beginPointerDrag(event, {
            kind: "repository",
            id: repo.id,
            label: repo.name,
          })
        }
      />
    ));

  const renderFolders = (parentId: string | null) =>
    (byParent.get(parentId) ?? []).map((group) => {
      const isCollapsed = collapsed[group.id] === true;
      const highlighted = dropTarget === group.id;
      const count = childCount(group.id);
      const folderRepos = reposInGroupTree(group.id);
      const folderRepoIds = folderRepos.map((repo) => repo.id);
      const folderAllSelected =
        folderRepoIds.length > 0 && folderRepoIds.every((id) => selected.has(id));
      const folderSomeSelected =
        folderRepoIds.some((id) => selected.has(id)) && !folderAllSelected;
      return (
        <li key={group.id}>
          <div
            {...{ [DROP_ATTR]: group.id }}
            className={cn(
              "gm-tree-folder group flex min-h-9 items-center gap-0.5 rounded-[var(--radius-md)] py-0.5 pe-0.5 ps-0.5",
              highlighted && "gm-tree-drop",
              draggingId === group.id && "opacity-40",
            )}
          >
            <span
              className="gm-tree-grip flex size-5 shrink-0 cursor-grab items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] opacity-45 transition-opacity hover:bg-[var(--color-bg-muted)] hover:opacity-100 active:cursor-grabbing"
              title="Drag folder"
              onPointerDown={(event) =>
                beginPointerDrag(event, {
                  kind: "group",
                  id: group.id,
                  label: group.name,
                })
              }
            >
              <GripIcon />
            </span>
            {showSelectionChrome ? (
              <input
                type="checkbox"
                className="size-3.5 shrink-0 accent-[var(--color-accent)]"
                checked={folderAllSelected}
                ref={(node) => {
                  if (node) node.indeterminate = folderSomeSelected;
                }}
                disabled={folderRepoIds.length === 0}
                aria-label={
                  folderAllSelected
                    ? `Deselect repositories in ${group.name}`
                    : `Select all repositories in ${group.name}`
                }
                title={
                  folderRepoIds.length === 0
                    ? "No repositories in this folder"
                    : folderAllSelected
                      ? "Deselect folder repos"
                      : "Select all in folder"
                }
                onChange={() => selectFolderRepos(group.id)}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              />
            ) : null}
            <button
              type="button"
              className="gm-tree-chevron flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text)]"
              data-open={!isCollapsed}
              aria-label={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
              aria-expanded={!isCollapsed}
              onClick={() =>
                setCollapsed((current) => ({ ...current, [group.id]: !isCollapsed }))
              }
            >
              <ChevronIcon />
            </button>
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 text-start"
              onClick={() =>
                setCollapsed((current) => ({ ...current, [group.id]: !isCollapsed }))
              }
              onPointerDown={(event) => {
                if ((event.target as HTMLElement).closest("button") !== event.currentTarget) {
                  return;
                }
                beginPointerDrag(event, {
                  kind: "group",
                  id: group.id,
                  label: group.name,
                });
              }}
            >
              <span
                className={cn(
                  "gm-tree-icon",
                  isCollapsed ? "gm-tree-icon--muted" : "gm-tree-icon--folder",
                )}
              >
                <FolderIcon open={!isCollapsed} />
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold tracking-tight text-[var(--color-text)]">
                {group.name}
              </span>
              <span className="gm-tree-badge">{count}</span>
            </button>
            <Dropdown
              label="⋯"
              ariaLabel={`Folder actions for ${group.name}`}
              menuTitle={group.name}
              menuSubtitle="Folder"
              className="gm-tree-more"
              items={[
                {
                  id: "rename",
                  label: "Rename",
                  hint: "Change folder name",
                  icon: <MenuRenameIcon />,
                  onSelect: () => {
                    const name = group.name;
                    const groupId = group.id;
                    // Defer so the menu click does not hit the dialog backdrop.
                    window.setTimeout(() => {
                      setFolderName(name);
                      setFolderDialog({ mode: "rename", groupId, name });
                    }, 0);
                  },
                },
                {
                  id: "sub",
                  label: "New subfolder",
                  hint: "Nested group",
                  icon: <MenuSubfolderIcon />,
                  onSelect: () => {
                    const parentId = group.id;
                    window.setTimeout(() => {
                      setFolderName("");
                      setFolderDialog({ mode: "create", parentId });
                      setCollapsed((current) => ({ ...current, [parentId]: false }));
                    }, 0);
                  },
                },
                {
                  id: "select-folder",
                  label: folderAllSelected ? "Deselect folder repos" : "Select all in folder",
                  hint:
                    folderRepoIds.length === 0
                      ? "Empty folder"
                      : `${folderRepoIds.length} repositor${folderRepoIds.length === 1 ? "y" : "ies"}`,
                  icon: <MenuMoveHereIcon />,
                  disabled: folderRepoIds.length === 0,
                  separatorBefore: true,
                  onSelect: () => selectFolderRepos(group.id),
                },
                {
                  id: "move-selected",
                  label: "Move selected here",
                  hint: selected.size
                    ? `${selected.size} selected`
                    : "Select repos first",
                  icon: <MenuMoveHereIcon />,
                  disabled: selected.size === 0,
                  onSelect: () => void moveItems([...selected], null, group.id),
                },
                {
                  id: "fetch",
                  label: "Fetch",
                  hint: "All repos in folder",
                  icon: <MenuFetchIcon />,
                  separatorBefore: true,
                  onSelect: () => void runBulk("fetch", group.id),
                },
                {
                  id: "pull",
                  label: "Pull",
                  hint: "Fast-forward only",
                  icon: <MenuPullIcon />,
                  onSelect: () => void runBulk("pull", group.id),
                },
                {
                  id: "push",
                  label: "Push",
                  hint: "All repos in folder",
                  icon: <MenuPushIcon />,
                  onSelect: () => void runBulk("push", group.id),
                },
                {
                  id: "delete",
                  label: "Delete folder",
                  hint: "Repos stay on disk",
                  icon: <MenuRemoveIcon />,
                  danger: true,
                  separatorBefore: true,
                  onSelect: () => {
                    const groupId = group.id;
                    window.setTimeout(() => setDeleteGroupId(groupId), 0);
                  },
                },
              ]}
            />
          </div>
          {isCollapsed ? null : (
            <ul className="min-h-6" {...{ [DROP_ATTR]: group.id }}>
              {renderFolders(group.id)}
              {renderRepos(group.id)}
            </ul>
          )}
        </li>
      );
    });

  const selectedCount = selected.size;
  const hasRepos = repositories.length > 0;
  const showSelectionChrome = selectMode || selectedCount > 0;

  return (
    <div className="relative space-y-2">
      <div className="gm-tree-toolbar flex items-center justify-between gap-2 px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="gm-tree-icon gm-tree-icon--brand">
            <TreeHeaderIcon />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-accent)]">
              Library
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {hasRepos ? (
            <Button
              size="sm"
              variant={showSelectionChrome ? "secondary" : "ghost"}
              disabled={bulkBusy || busy}
              onClick={() => {
                if (showSelectionChrome) {
                  clearSelection();
                  setSelectMode(false);
                } else {
                  setSelectMode(true);
                }
              }}
              title="Select repositories for bulk actions"
            >
              {showSelectionChrome ? "Done" : "Select"}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            disabled={!workspaceId || busy}
            onClick={() => {
              setFolderName("");
              setFolderDialog({ mode: "create", parentId: null });
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <PlusFolderIcon />
              Folder
            </span>
          </Button>
        </div>
      </div>

      {selectedCount > 0 ? (
        <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_70%,transparent)] px-1.5 py-1.5">
          <div className="flex items-center gap-2 px-0.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="size-3.5 shrink-0 accent-[var(--color-accent)]"
                checked={allSelected}
                ref={(node) => {
                  if (node) node.indeterminate = someSelected;
                }}
                aria-label={allSelected ? "Deselect all repositories" : "Select all repositories"}
                onChange={toggleSelectAll}
              />
              <span className="min-w-0 truncate text-[11px] font-medium text-[var(--color-text)]">
                {allSelected
                  ? "All selected"
                  : `${selectedCount} of ${repositories.length} selected`}
              </span>
            </label>
            <button
              type="button"
              className="shrink-0 text-[10px] text-[var(--color-accent)] hover:underline"
              onClick={() => {
                clearSelection();
                setSelectMode(false);
              }}
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy || !workspaceId}
              onClick={() => {
                const ids = [...selected];
                window.setTimeout(() => openMoveDialog(ids), 0);
              }}
            >
              {selectedCount > 1 ? `Move ${selectedCount}` : "Move"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("fetch", "selected")}
            >
              Fetch
            </Button>
            <Button
              size="sm"
              variant={behindCount > 0 ? "primary" : "secondary"}
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("pull", "selected")}
            >
              Pull
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy}
              onClick={() => void runBulk("push", "selected")}
            >
              Push
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={bulkBusy || busy}
              onClick={() => {
                const ids = [...selected];
                window.setTimeout(() => onUnregister(ids), 0);
              }}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : null}

      {repositories.length === 0 && groups.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[color-mix(in_srgb,var(--color-neon)_35%,var(--color-border))] bg-[var(--color-bg)]/40 px-3 py-3">
          <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            Create a folder, then drag repositories into it to organize your library.
          </p>
        </div>
      ) : (
        <ul
          className={cn(
            "forge-tree gm-tree-panel min-h-12 p-1.5",
            dropTarget === "root" && "gm-tree-drop",
          )}
          {...{ [DROP_ATTR]: "root" }}
        >
          {renderFolders(null)}
          {renderRepos(null)}
        </ul>
      )}

      {pointerDrag?.active ? (
        <div
          className="pointer-events-none fixed z-[var(--z-toast)] flex max-w-[14rem] items-center gap-2 truncate rounded-[var(--radius-md)] border border-[var(--color-neon)] bg-[var(--color-bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] shadow-[var(--shadow-md)]"
          style={{ left: pointerDrag.x + 12, top: pointerDrag.y + 12 }}
        >
          <span className="gm-tree-icon gm-tree-icon--brand text-white">
            {pointerDrag.item.kind === "group" ? <FolderIcon open /> : <RepoIcon />}
          </span>
          <span className="truncate">{pointerDrag.item.label}</span>
        </div>
      ) : null}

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
        open={moveDialog !== null}
        title={
          moveTargets.length > 1
            ? `Move ${moveTargets.length} repositories`
            : "Move to folder"
        }
        description="Choose a VORIX folder. Files on disk are not moved."
        className="gm-move-dialog max-w-md"
        onClose={() => {
          if (!busy) setMoveDialog(null);
        }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setMoveDialog(null)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                if (!moveDialog) return;
                void moveItems(moveDialog.repositoryIds, null, moveDialog.targetId);
              }}
            >
              {moveTargets.length > 1
                ? `Move ${moveTargets.length}`
                : "Move"}
            </Button>
          </>
        }
      >
        <div className="gm-move-banner">
          <span className="gm-move-banner-icon" aria-hidden>
            <MenuMoveIcon />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--color-text)]">
              {moveTargets.length > 1
                ? `${moveTargets.length} repositories selected`
                : "One repository selected"}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
              Pick a destination folder below, or Library root.
            </p>
          </div>
        </div>

        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          Moving
        </p>
        <ul className="gm-move-repo-list" aria-label="Repositories to move">
          {moveTargets.map((repo) => (
            <li key={repo.id} className="gm-move-repo-row">
              <span className="gm-move-repo-icon" aria-hidden>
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

        <p className="mb-1.5 mt-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          Destination folder
        </p>
        <div className="gm-move-folder-list" role="listbox" aria-label="Destination folder">
          {folderOptions.map((option) => {
            const active = (moveDialog?.targetId ?? null) === option.id;
            return (
              <button
                key={option.id ?? "root"}
                type="button"
                role="option"
                aria-selected={active}
                className={cn("gm-move-folder-row", active && "gm-move-folder-row--active")}
                style={{ paddingInlineStart: `${0.6 + option.depth * 0.85}rem` }}
                onClick={() =>
                  setMoveDialog((current) =>
                    current ? { ...current, targetId: option.id } : current,
                  )
                }
              >
                <span className="gm-move-folder-icon" aria-hidden>
                  {option.id === null ? <TreeHeaderIcon /> : <FolderIcon open={active} />}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">
                  {option.label}
                </span>
                {active ? (
                  <span className="shrink-0 text-[10px] font-semibold text-[var(--color-accent)]">
                    Selected
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {groups.length === 0 ? (
          <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
            No folders yet. Create one with Folder, then move repositories into it.
          </p>
        ) : null}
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

      <Dialog
        open={stashPrompt !== null}
        title="Stash local changes and pull?"
        description={
          stashPrompt
            ? `${stashPrompt.results.length} repositor${
                stashPrompt.results.length === 1 ? "y has" : "ies have"
              } local changes that would be overwritten. VORIX can stash them, pull, then re-apply the stash (like GitHub Desktop).`
            : undefined
        }
        onClose={() => {
          if (!bulkBusy) setStashPrompt(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => setStashPrompt(null)}
            >
              Not now
            </Button>
            <Button
              loading={bulkBusy}
              onClick={() => {
                if (!stashPrompt) return;
                const scope = stashPrompt.scope;
                const onlyIds = new Set(
                  stashPrompt.results.map((result) => result.repositoryId),
                );
                setStashPrompt(null);
                // Temporarily select only the blocked repos via a dedicated pull pass
                void (async () => {
                  const targets = repositories
                    .filter((repo) => onlyIds.has(repo.id))
                    .map((repo) => ({ id: repo.id, name: repo.name }));
                  if (targets.length === 0) return;
                  setBulkBusy(true);
                  showFeedback("info", "Stashing & pulling…", `0/${targets.length}`);
                  try {
                    const results = await runBulkRemoteAction(
                      "pull",
                      targets,
                      (done, total, name) => {
                        if (done < total) {
                          showFeedback(
                            "info",
                            "Stashing & pulling…",
                            `${done}/${total} · ${name}`,
                          );
                        }
                      },
                      { stashAndPull: true },
                    );
                    const summary = summarizeBulkResults("pull", results);
                    showFeedback(summary.tone, summary.title, summary.detail);
                    await refreshStatuses(targets.map((repo) => repo.id));
                  } finally {
                    setBulkBusy(false);
                  }
                  void scope;
                })();
              }}
            >
              Stash & pull
            </Button>
          </>
        }
      >
        {stashPrompt ? (
          <ul className="max-h-40 space-y-1 overflow-auto text-xs text-[var(--color-text-muted)]">
            {stashPrompt.results.map((result) => (
              <li key={result.repositoryId} className="truncate">
                {result.name}
              </li>
            ))}
          </ul>
        ) : null}
      </Dialog>
    </div>
  );
}

const RepoRow = memo(function RepoRow({
  repo,
  active,
  selected,
  showCheckbox,
  dragging,
  status,
  onToggleSelect,
  onOpen,
  onMove,
  onFetch,
  onPull,
  onPush,
  onOpenInSystem,
  onUnregister,
  onPointerDragStart,
}: {
  repo: Repository;
  active: boolean;
  selected: boolean;
  showCheckbox: boolean;
  dragging: boolean;
  status: RepositoryFolderListProps["activeStatus"];
  onToggleSelect: () => void;
  onOpen: () => void;
  onMove: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
  onOpenInSystem: (action: "reveal" | "terminal" | "editor") => void;
  onUnregister: () => void;
  onPointerDragStart: (event: ReactPointerEvent) => void;
}) {
  const menuItems = useMemo(
    () => [
      {
        id: "open",
        label: "Open",
        hint: "Focus this repository",
        icon: <MenuOpenIcon />,
        onSelect: onOpen,
      },
      {
        id: "reveal",
        label: "Show in Finder",
        hint: "Reveal on disk",
        separatorBefore: true,
        onSelect: () => onOpenInSystem("reveal"),
      },
      {
        id: "terminal",
        label: "Open in Terminal",
        hint: "Shell at repo root",
        onSelect: () => onOpenInSystem("terminal"),
      },
      {
        id: "editor",
        label: "Open in Editor",
        hint: "External editor",
        onSelect: () => onOpenInSystem("editor"),
      },
      {
        id: "fetch",
        label: "Fetch",
        hint: "Update remote refs",
        icon: <MenuFetchIcon />,
        separatorBefore: true,
        onSelect: onFetch,
      },
      {
        id: "pull",
        label: "Pull",
        hint: "Use Settings → pull strategy",
        icon: <MenuPullIcon />,
        onSelect: onPull,
      },
      {
        id: "push",
        label: "Push",
        hint:
          status?.ahead && status.ahead > 0
            ? `${status.ahead} commit${status.ahead === 1 ? "" : "s"} ahead`
            : "Publish local commits",
        icon: <MenuPushIcon />,
        onSelect: onPush,
      },
      {
        id: "move",
        label: "Move to folder",
        hint: "Organize in the library",
        icon: <MenuMoveIcon />,
        separatorBefore: true,
        onSelect: onMove,
      },
      {
        id: "unregister",
        label: "Remove from VORIX",
        hint: "Leaves files on disk",
        icon: <MenuRemoveIcon />,
        danger: true,
        separatorBefore: true,
        onSelect: onUnregister,
      },
    ],
    [onOpen, onOpenInSystem, onFetch, onPull, onPush, onMove, onUnregister, status?.ahead],
  );

  return (
    <li className={cn("group relative", dragging && "opacity-40")}>
      <div
        title={`${repo.path} — drag to move between local folders`}
        className={cn(
          "gm-tree-repo flex w-full items-center gap-0.5 rounded-[var(--radius-md)] py-1.5 ps-1 pe-0.5 text-start",
          active && "gm-tree-repo--active",
          !active && selected && "gm-tree-repo--selected",
          (status?.conflicted ?? 0) > 0 && "gm-tree-repo--conflict",
          (status?.behind ?? 0) > 0 &&
            !(status?.conflicted ?? 0) &&
            "gm-tree-repo--behind",
        )}
      >
        <span
          className="gm-tree-grip flex size-5 shrink-0 cursor-grab items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] opacity-45 transition-opacity hover:bg-[var(--color-bg-muted)] hover:opacity-100 active:cursor-grabbing"
          aria-label={`Drag ${repo.name}`}
          title="Drag onto a folder"
          onPointerDown={onPointerDragStart}
        >
          <GripIcon />
        </span>
        {showCheckbox ? (
          <input
            type="checkbox"
            className="size-3.5 shrink-0 accent-[var(--color-accent)]"
            checked={selected}
            aria-label={`Select ${repo.name}`}
            onChange={onToggleSelect}
            onPointerDown={(event) => event.stopPropagation()}
          />
        ) : null}
        <button
          type="button"
          className="min-w-0 flex-1 cursor-grab text-start active:cursor-grabbing"
          onClick={onOpen}
          onPointerDown={onPointerDragStart}
        >
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "gm-tree-icon relative",
                active ? "gm-tree-icon--repo-active" : "gm-tree-icon--muted",
              )}
            >
              <RepoIcon />
              <span
                className={cn(
                  "gm-tree-status",
                  (status?.conflicted ?? 0) > 0
                    ? "gm-tree-status--conflict"
                    : status?.dirty
                      ? "gm-tree-status--dirty"
                      : (status?.behind ?? 0) > 0
                        ? "gm-tree-status--behind"
                        : active
                          ? "gm-tree-status--clean"
                          : "gm-tree-status--idle",
                )}
                aria-hidden
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-[var(--color-text)]">
                {repo.name}
              </span>
              {status?.branch ? (
                <span className="gm-tree-branch max-w-full">
                  <BranchIcon className="shrink-0 opacity-80" />
                  <span className="truncate">{status.branch}</span>
                  {status.ahead > 0 ? (
                    <button
                      type="button"
                      className="gm-tree-sync inline-flex items-center gap-0.5 hover:text-[var(--color-accent)]"
                      title={`Push ${status.ahead}`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onPush();
                      }}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      {status.ahead}
                      <ArrowUpIcon />
                    </button>
                  ) : null}
                  {status.behind > 0 ? (
                    <button
                      type="button"
                      className="gm-tree-sync gm-tree-sync--behind inline-flex items-center gap-0.5 hover:text-[var(--color-accent)]"
                      title={`Pull ${status.behind}`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onPull();
                      }}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      {status.behind}
                      <ArrowDownIcon />
                    </button>
                  ) : null}
                  {(status.conflicted ?? 0) > 0 ? (
                    <span className="gm-tree-conflict">
                      {status.conflicted} conflict{(status.conflicted ?? 0) === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  {status.dirty && !(status.conflicted ?? 0) ? (
                    <span className="gm-tree-dirty">dirty</span>
                  ) : null}
                </span>
              ) : null}
            </span>
          </span>
        </button>
        <Dropdown
          label="⋯"
          ariaLabel={`Actions for ${repo.name}`}
          menuTitle={repo.name}
          menuSubtitle="Repository"
          className="gm-tree-more shrink-0"
          items={menuItems}
        />
      </div>
    </li>
  );
});
