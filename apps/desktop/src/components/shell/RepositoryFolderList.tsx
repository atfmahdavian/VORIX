import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { Repository, RepositoryGroup } from "@gitmanager/shared-types";
import { Button, ContextMenu, Dialog, Dropdown, Input, cn } from "@gitmanager/ui";
import { queryKeys, useLibrarySyncStatuses, useSettingsQuery } from "@/hooks/queries";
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
  SelectRowsIcon,
  TreeHeaderIcon,
} from "./TreeIcons";

type DragItem = { kind: "repository" | "group"; id: string; label: string };

/** Where a drag would land. `blocked` means the move is not allowed. */
type DropSite = {
  /** Folder id, or null for the library root. */
  id: string | null;
  label: string;
  blocked: boolean;
};

type PointerDragState = {
  item: DragItem;
  x: number;
  y: number;
  active: boolean;
  originX: number;
  originY: number;
};

const DROP_ATTR = "data-gm-drop";

function readDropElement(clientX: number, clientY: number): Element | null {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return null;
  return el.closest(`[${DROP_ATTR}]`);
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
  /** Unified library chrome: title row + icon actions + optional filter. */
  libraryChrome?: {
    title: string;
    count: number;
    addControl: ReactNode;
    filter: string;
    onFilterChange: (value: string) => void;
    filterPlaceholder: string;
    filterAria: string;
  };
}

export function RepositoryFolderList({
  workspaceId,
  repositories,
  groups,
  activeRepositoryId,
  activeStatus,
  onOpen,
  onUnregister,
  libraryChrome,
}: RepositoryFolderListProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);
  const settingsQuery = useSettingsQuery();
  const pullStrategy = settingsQuery.data?.pullStrategy ?? "ff-only";
  const dragRef = useRef<PointerDragState | null>(null);
  const suppressClickRef = useRef(false);

  const treeRef = useRef<HTMLDivElement | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dropSite, setDropSite] = useState<DropSite | null>(null);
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
      { id: null, label: t("library.libraryRoot"), depth: 0 },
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
  }, [byParent, t]);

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
      showFeedback("error", t("library.noWorkspace"), t("library.noWorkspaceBody"));
      return;
    }
    setBusy(true);
    try {
      let changed = false;
      if (movingGroupId) {
        if (movingGroupId === parentId) return;
        const group = groups.find((entry) => entry.id === movingGroupId);
        if ((group?.parentGroupId ?? null) !== parentId) {
          await nativeApi.moveRepositoryGroup(movingGroupId, parentId);
          changed = true;
        }
      }
      for (const repositoryId of repositoryIds) {
        const repo = repositories.find((entry) => entry.id === repositoryId);
        if ((repo?.groupId ?? null) === parentId) continue;
        await nativeApi.assignRepositoryGroup(repositoryId, parentId);
        changed = true;
      }
      if (!changed) {
        const folderLabel =
          parentId === null
            ? t("library.libraryRoot")
            : groups.find((g) => g.id === parentId)?.name ?? t("library.folderKind");
        showFeedback("info", t("library.alreadyInFolder"), folderLabel);
        setMoveDialog(null);
        return;
      }
      await refresh();
      const folderLabel =
        parentId === null
          ? t("library.libraryRoot")
          : groups.find((g) => g.id === parentId)?.name ?? t("library.folderKind");
      const movedCount = repositoryIds.length;
      showFeedback(
        "success",
        movedCount > 1 ? t("library.movedMany", { count: movedCount }) : t("library.movedOne"),
        t("library.movedInto", { folder: folderLabel }),
      );
      setMoveDialog(null);
      setSelected(new Set());
    } catch (err) {
      fail(err, t("library.moveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const moveItemsRef = useRef(moveItems);
  moveItemsRef.current = moveItems;

  /** True when `nodeId` is `ancestorId` or sits below it in the folder tree. */
  const groupIsInside = (nodeId: string, ancestorId: string): boolean => {
    let current: string | null = nodeId;
    const seen = new Set<string>();
    while (current) {
      if (current === ancestorId) return true;
      if (seen.has(current)) return false;
      seen.add(current);
      current = groups.find((group) => group.id === current)?.parentGroupId ?? null;
    }
    return false;
  };

  /**
   * Resolve the folder under the pointer. Returns null when the pointer is
   * outside the library tree, so a drop there cancels the move instead of
   * silently sending the item to the library root.
   */
  const resolveDropSite = (
    item: DragItem,
    clientX: number,
    clientY: number,
  ): DropSite | null => {
    const tree = treeRef.current;
    const hit = document.elementFromPoint(clientX, clientY);
    if (!tree || !hit || !tree.contains(hit)) return null;
    const node = readDropElement(clientX, clientY);
    if (!node) return null;
    const raw = node.getAttribute(DROP_ATTR);
    if (raw === null) return null;
    const id = raw === "root" ? null : raw;
    const label =
      id === null
        ? t("library.libraryRoot")
        : groups.find((group) => group.id === id)?.name ?? t("library.folderKind");
    const blocked = item.kind === "group" && id !== null && groupIsInside(id, item.id);
    return { id, label, blocked };
  };

  const resolveDropSiteRef = useRef(resolveDropSite);
  resolveDropSiteRef.current = resolveDropSite;
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const endDrag = () => {
      dragRef.current = null;
      setPointerDrag(null);
      setDropSite(null);
      document.body.style.removeProperty("user-select");
    };

    const onMove = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const dx = event.clientX - current.originX;
      const dy = event.clientY - current.originY;
      const active = current.active || Math.hypot(dx, dy) >= 5;
      if (!active) return;
      if (!current.active) {
        suppressClickRef.current = true;
        document.body.style.userSelect = "none";
      }
      const next: PointerDragState = {
        ...current,
        active: true,
        x: event.clientX,
        y: event.clientY,
      };
      dragRef.current = next;
      setPointerDrag(next);
      setDropSite(resolveDropSiteRef.current(current.item, event.clientX, event.clientY));
    };

    const onUp = (event: PointerEvent) => {
      const current = dragRef.current;
      const wasActive = Boolean(current?.active);
      endDrag();
      if (!current || !wasActive) return;

      const site = resolveDropSiteRef.current(current.item, event.clientX, event.clientY);
      // Released outside the library tree: cancel, do not move.
      if (!site) return;
      if (site.blocked) {
        showFeedback("error", tRef.current("library.moveBlocked"));
        return;
      }
      if (current.item.kind === "group" && current.item.id === site.id) return;
      void moveItemsRef.current(
        current.item.kind === "repository" ? [current.item.id] : [],
        current.item.kind === "group" ? current.item.id : null,
        site.id,
      );
    };

    // Escape or a lost pointer cancels without moving anything.
    const onCancel = () => endDrag();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dragRef.current) endDrag();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.removeProperty("user-select");
    };
  }, [showFeedback]);

  // Hover a collapsed folder during a drag: open it so nested folders are reachable.
  useEffect(() => {
    if (!dropSite || dropSite.blocked || dropSite.id === null) return;
    const groupId = dropSite.id;
    if (collapsed[groupId] !== true) return;
    const timer = window.setTimeout(() => {
      setCollapsed((current) => (current[groupId] ? { ...current, [groupId]: false } : current));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [dropSite, collapsed]);

  const beginPointerDrag = (
    event: ReactPointerEvent,
    item: DragItem,
  ) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    // Start from a clean drop state, even after a previous interrupted drag.
    setDropSite(null);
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
      showFeedback("error", t("library.noWorkspace"), t("library.noWorkspaceBody"));
      return;
    }
    const name = folderName.trim();
    if (!name) {
      showFeedback("error", t("library.nameRequired"), t("library.nameRequiredBody"));
      return;
    }
    setBusy(true);
    try {
      if (folderDialog.mode === "create") {
        await nativeApi.createRepositoryGroup(workspaceId, name, folderDialog.parentId);
        showFeedback("success", t("library.folderCreated"), name);
      } else {
        await nativeApi.renameRepositoryGroup(folderDialog.groupId, name);
        showFeedback("success", t("library.folderRenamed"), name);
      }
      setFolderDialog(null);
      setFolderName("");
      await refresh();
    } catch (err) {
      fail(
        err,
        folderDialog.mode === "create" ? t("library.createFolderFailed") : t("library.renameFolderFailed"),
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
      showFeedback("success", t("library.folderDeleted"));
    } catch (err) {
      fail(err, t("library.deleteFolderFailed"));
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
      showFeedback("info", t("library.noReposInFolder"));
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
      showFeedback("info", t("library.selectFirst"));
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
      showFeedback("info", options?.emptyMessage ?? t("library.nothingToRun"));
      return;
    }
    if (bulkBusy || busy) return;
    setBulkBusy(true);
    const label =
      action === "fetch"
        ? t("common.fetch")
        : action === "pull"
          ? options?.stashAndPull
            ? t("pulse.stashAndPull")
            : t("common.pull")
          : t("common.push");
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
        { stashAndPull: options?.stashAndPull, pullStrategy },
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
        scope === "selected" ? t("library.selectFirst") : t("library.nothingToRun"),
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
  // Keep the drag chip on screen, clear of the pointer.
  const ghostPoint = (value: number, limit: number) =>
    Number.isFinite(value) ? Math.max(4, Math.min(value, limit)) : 0;
  const ghostX = ghostPoint((pointerDrag?.x ?? 0) + 14, window.innerWidth - 240);
  const ghostY = ghostPoint((pointerDrag?.y ?? 0) + 16, window.innerHeight - 52);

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
              showFeedback("error", t("common.open"), details);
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
      const highlighted = dropSite?.id === group.id && !dropSite.blocked;
      const dropBlocked = dropSite?.id === group.id && dropSite.blocked;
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
              "gm-tree-folder group flex min-h-7 items-center gap-0.5 rounded-[var(--radius-md)] py-0 pe-0.5 ps-0.5",
              highlighted && "gm-tree-drop",
              dropBlocked && "gm-tree-drop--blocked",
              draggingId === group.id && "opacity-40",
            )}
          >
            <span
              className="gm-tree-grip flex size-5 shrink-0 cursor-grab items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] opacity-0 transition-opacity hover:bg-[var(--color-bg-muted)] group-hover:opacity-70 focus-visible:opacity-100 active:cursor-grabbing"
              title={t("library.dragFolder")}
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
                className="gm-tree-check"
                checked={folderAllSelected}
                ref={(node) => {
                  if (node) node.indeterminate = folderSomeSelected;
                }}
                disabled={folderRepoIds.length === 0}
                aria-label={
                  folderAllSelected
                    ? t("library.deselectFolderRepos")
                    : t("library.selectFolderRepos")
                }
                title={
                  folderRepoIds.length === 0
                    ? t("library.noReposInFolder")
                    : folderAllSelected
                      ? t("library.deselectFolderRepos")
                      : t("library.selectFolderRepos")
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
              <span className="min-w-0 flex-1 truncate text-caption font-semibold tracking-tight text-[var(--color-text)]">
                {group.name}
              </span>
              {count > 0 ? <span className="gm-tree-badge">{count}</span> : null}
            </button>
            <Dropdown
              label="⋯"
              ariaLabel={`Folder actions for ${group.name}`}
              menuTitle={group.name}
              menuSubtitle={t("library.folderKind")}
              className="gm-tree-more"
              items={[
                {
                  id: "rename",
                  label: t("common.rename"),
                  hint: t("library.renameHint"),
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
                  label: t("library.newSubfolder"),
                  hint: t("library.newSubfolderHint"),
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
                  label: folderAllSelected
                    ? t("library.deselectFolderRepos")
                    : t("library.selectFolderRepos"),
                  hint:
                    folderRepoIds.length === 0
                      ? t("library.emptyFolder")
                      : t("library.manySelected", { count: folderRepoIds.length }),
                  icon: <MenuMoveHereIcon />,
                  disabled: folderRepoIds.length === 0,
                  separatorBefore: true,
                  onSelect: () => selectFolderRepos(group.id),
                },
                {
                  id: "move-selected",
                  label: t("library.moveSelectedHere"),
                  hint: selected.size
                    ? t("library.manySelected", { count: selected.size })
                    : t("library.selectReposFirst"),
                  icon: <MenuMoveHereIcon />,
                  disabled: selected.size === 0,
                  onSelect: () => void moveItems([...selected], null, group.id),
                },
                {
                  id: "fetch",
                  label: t("common.fetch"),
                  hint: t("library.folderActionHint"),
                  icon: <MenuFetchIcon />,
                  separatorBefore: true,
                  onSelect: () => void runBulk("fetch", group.id),
                },
                {
                  id: "pull",
                  label: t("common.pull"),
                  hint: t("library.pullHint"),
                  icon: <MenuPullIcon />,
                  onSelect: () => void runBulk("pull", group.id),
                },
                {
                  id: "push",
                  label: t("common.push"),
                  hint: t("library.folderActionHint"),
                  icon: <MenuPushIcon />,
                  onSelect: () => void runBulk("push", group.id),
                },
                {
                  id: "delete",
                  label: t("library.deleteFolder"),
                  hint: t("library.deleteFolderHint"),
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

  const headerActions = (
    <div className="gm-repo-rail-actions" role="toolbar" aria-label={t("shell.library")}>
      <button
        type="button"
        className="gm-repo-icon-btn"
        disabled={!workspaceId || busy}
        title={t("library.newFolder")}
        aria-label={t("library.newFolder")}
        onClick={() => {
          setFolderName("");
          setFolderDialog({ mode: "create", parentId: null });
        }}
      >
        <PlusFolderIcon />
      </button>
      {hasRepos ? (
        <button
          type="button"
          className={cn("gm-repo-icon-btn", showSelectionChrome && "gm-repo-icon-btn--active")}
          disabled={bulkBusy || busy}
          title={
            showSelectionChrome ? t("common.done") : t("library.selectTitle")
          }
          aria-label={showSelectionChrome ? t("common.done") : t("common.select")}
          aria-pressed={showSelectionChrome}
          onClick={() => {
            if (showSelectionChrome) {
              clearSelection();
              setSelectMode(false);
            } else {
              setSelectMode(true);
            }
          }}
        >
          <SelectRowsIcon />
        </button>
      ) : null}
      {libraryChrome?.addControl}
    </div>
  );

  const bulkBar =
    selectedCount > 0 ? (
      <div className="gm-repo-bulk">
        <div className="gm-repo-bulk-head">
          <label className="gm-repo-bulk-all">
            <input
              type="checkbox"
              checked={allSelected}
              ref={(node) => {
                if (node) node.indeterminate = someSelected;
              }}
              aria-label={allSelected ? t("library.deselectAll") : t("library.selectAll")}
              onChange={toggleSelectAll}
            />
            <span className="gm-repo-bulk-label">
              {allSelected
                ? t("library.allSelected")
                : t("library.selectedOf", {
                    count: selectedCount,
                    total: repositories.length,
                  })}
            </span>
          </label>
          <button
            type="button"
            className="gm-repo-bulk-clear"
            title={t("common.clear")}
            aria-label={t("common.clear")}
            onClick={() => {
              clearSelection();
              setSelectMode(false);
            }}
          >
            <span aria-hidden className="gm-repo-bulk-x">
              ×
            </span>
          </button>
        </div>
        <div className="gm-repo-bulk-actions">
          <button
            type="button"
            className="gm-bulk-chip"
            disabled={bulkBusy || busy || !workspaceId}
            onClick={() => {
              const ids = [...selected];
              window.setTimeout(() => openMoveDialog(ids), 0);
            }}
          >
            <MenuMoveIcon />
            {selectedCount > 1
              ? t("library.moveCount", { count: selectedCount })
              : t("common.move")}
          </button>
          <button
            type="button"
            className="gm-bulk-chip"
            disabled={bulkBusy || busy}
            onClick={() => void runBulk("fetch", "selected")}
          >
            <MenuFetchIcon />
            {t("common.fetch")}
          </button>
          <button
            type="button"
            className={cn("gm-bulk-chip", behindCount > 0 && "gm-bulk-chip--accent")}
            disabled={bulkBusy || busy}
            onClick={() => void runBulk("pull", "selected")}
          >
            <MenuPullIcon />
            {t("common.pull")}
          </button>
          <button
            type="button"
            className="gm-bulk-chip"
            disabled={bulkBusy || busy}
            onClick={() => void runBulk("push", "selected")}
          >
            <MenuPushIcon />
            {t("common.push")}
          </button>
          <span className="gm-repo-bulk-spacer" aria-hidden />
          <button
            type="button"
            className="gm-bulk-chip gm-bulk-chip--danger"
            title={t("common.remove")}
            aria-label={t("common.remove")}
            disabled={bulkBusy || busy}
            onClick={() => {
              const ids = [...selected];
              window.setTimeout(() => onUnregister(ids), 0);
            }}
          >
            <MenuRemoveIcon />
          </button>
        </div>
      </div>
    ) : null;

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {libraryChrome ? (
        <>
          <div className="gm-repo-rail-head">
            <p className="gm-repo-rail-title">
              {libraryChrome.title}{" "}
              {libraryChrome.count > 0 ? (
                <span className="gm-repo-rail-count">{libraryChrome.count}</span>
              ) : null}
            </p>
            {headerActions}
          </div>
          <div className="gm-repo-rail-filter">
            <Input
              aria-label={libraryChrome.filterAria}
              placeholder={libraryChrome.filterPlaceholder}
              value={libraryChrome.filter}
              onChange={(event) => libraryChrome.onFilterChange(event.target.value)}
              className="h-7 border-[var(--color-border)] bg-[var(--color-bg)] text-micro"
            />
          </div>
        </>
      ) : (
        <div className="flex justify-end px-1 pb-1 pt-0.5">{headerActions}</div>
      )}

      {bulkBar}

      <div
        ref={treeRef}
        className={cn("gm-repo-rail-body forge-scroll", !libraryChrome && "px-0")}
      >
        {repositories.length === 0 && groups.length === 0 ? (
          <div className="gm-glass-chip mx-0.5 mt-1 rounded-[var(--radius-md)] px-3 py-3">
            <p className="text-micro leading-relaxed text-[var(--color-text-muted)]">
              {t("library.emptyHint")}
            </p>
          </div>
        ) : (
          <ul
            className={cn(
              "forge-tree gm-tree-panel min-h-12 border-0 bg-transparent p-0.5 shadow-none",
              dropSite && dropSite.id === null && !dropSite.blocked && "gm-tree-drop",
            )}
            {...{ [DROP_ATTR]: "root" }}
          >
            {renderFolders(null)}
            {renderRepos(null)}
          </ul>
        )}
      </div>

      {pointerDrag?.active
        ? createPortal(
            <div
              className={cn(
                "gm-library-drag-ghost",
                dropSite?.blocked && "gm-library-drag-ghost--blocked",
              )}
              style={{ transform: `translate3d(${ghostX}px, ${ghostY}px, 0)` }}
            >
              <span className="gm-tree-icon gm-tree-icon--brand text-white">
                {pointerDrag.item.kind === "group" ? <FolderIcon open /> : <RepoIcon />}
              </span>
              <span className="truncate text-[var(--color-text)]">{pointerDrag.item.label}</span>
              {dropSite ? (
                <>
                  <span className="gm-library-drag-ghost__arrow" aria-hidden>
                    →
                  </span>
                  <span className="min-w-0 truncate">{dropSite.label}</span>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}

      <Dialog
        open={folderDialog !== null}
        title={folderDialog?.mode === "rename" ? t("library.renameFolder") : t("library.newFolder")}
        onClose={() => setFolderDialog(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFolderDialog(null)}>
              {t("common.cancel")}
            </Button>
            <Button loading={busy} onClick={() => void saveFolder()}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <Input
          autoFocus
          label={t("common.name")}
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
            ? t("library.moveRepos", { count: moveTargets.length })
            : t("library.moveToFolder")
        }
        description={t("library.moveDesc")}
        className="gm-move-dialog max-w-md"
        onClose={() => {
          if (!busy) setMoveDialog(null);
        }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setMoveDialog(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                if (!moveDialog) return;
                void moveItems(moveDialog.repositoryIds, null, moveDialog.targetId);
              }}
            >
              {moveTargets.length > 1
                ? t("library.moveCount", { count: moveTargets.length })
                : t("common.move")}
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
                ? t("library.manySelected", { count: moveTargets.length })
                : t("library.oneSelected")}
            </p>
            <p className="mt-0.5 text-micro leading-relaxed text-[var(--color-text-muted)]">
              Pick a destination folder below, or Library root.
            </p>
          </div>
        </div>

        <p className="mb-1.5 text-micro font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          Moving
        </p>
        <ul className="gm-move-repo-list" aria-label={t("library.repositoriesToMove")}>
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
                  <span className="mt-0.5 block truncate forge-mono text-micro text-[var(--color-text-subtle)]">
                    {repo.path}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>

        <p className="mb-1.5 mt-3 text-micro font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          Destination folder
        </p>
        <div className="gm-move-folder-list" role="listbox" aria-label={t("library.destinationFolder")}>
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
                  <span className="shrink-0 text-micro font-semibold text-[var(--color-accent)]">
                    Selected
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {groups.length === 0 ? (
          <p className="mt-2 text-micro text-[var(--color-text-subtle)]">
            No folders yet. Create one with Folder, then move repositories into it.
          </p>
        ) : null}
      </Dialog>

      <Dialog
        open={deleteGroupId !== null}
        title={t("library.deleteFolder")}
        description={t("library.deleteFolderHint")}
        onClose={() => setDeleteGroupId(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteGroupId(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void removeFolder()}>
              {t("library.deleteFolder")}
            </Button>
          </>
        }
      />

      <Dialog
        open={stashPrompt !== null}
        title={t("pulse.stashPullTitle")}
        description={t("pulse.stashPullBody")}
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
              {t("common.cancel")}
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
                  showFeedback("info", `${t("pulse.stashAndPull")}…`, `0/${targets.length}`);
                  try {
                    const results = await runBulkRemoteAction(
                      "pull",
                      targets,
                      (done, total, name) => {
                        if (done < total) {
                          showFeedback(
                            "info",
                            `${t("pulse.stashAndPull")}…`,
                            `${done}/${total} · ${name}`,
                          );
                        }
                      },
                      { stashAndPull: true, pullStrategy },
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
              {t("pulse.stashAndPull")}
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
  const { t } = useTranslation();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(
    null,
  );
  const menuItems = useMemo(
    () => [
      {
        id: "open",
        label: t("common.open"),
        hint: t("library.openHint"),
        icon: <MenuOpenIcon />,
        onSelect: onOpen,
      },
      {
        id: "reveal",
        label: t("library.showInFinder"),
        hint: t("library.revealHint"),
        separatorBefore: true,
        onSelect: () => onOpenInSystem("reveal"),
      },
      {
        id: "terminal",
        label: t("library.openTerminal"),
        hint: t("library.terminalHint"),
        onSelect: () => onOpenInSystem("terminal"),
      },
      {
        id: "editor",
        label: t("library.openEditor"),
        hint: t("library.editorHint"),
        onSelect: () => onOpenInSystem("editor"),
      },
      {
        id: "fetch",
        label: t("common.fetch"),
        hint: t("library.fetchHint"),
        icon: <MenuFetchIcon />,
        separatorBefore: true,
        onSelect: onFetch,
      },
      {
        id: "pull",
        label: t("common.pull"),
        hint: t("library.pullHint"),
        icon: <MenuPullIcon />,
        onSelect: onPull,
      },
      {
        id: "push",
        label: t("common.push"),
        hint:
          status?.ahead && status.ahead > 0
            ? t("library.pushAhead", { count: status.ahead })
            : t("library.pushHint"),
        icon: <MenuPushIcon />,
        onSelect: onPush,
      },
      {
        id: "move",
        label: t("library.moveToFolder"),
        hint: t("library.moveHint"),
        icon: <MenuMoveIcon />,
        separatorBefore: true,
        onSelect: onMove,
      },
      {
        id: "unregister",
        label: t("library.removeFromApp"),
        hint: t("library.removeHint"),
        icon: <MenuRemoveIcon />,
        danger: true,
        separatorBefore: true,
        onSelect: onUnregister,
      },
    ],
    [t, onOpen, onOpenInSystem, onFetch, onPull, onPush, onMove, onUnregister, status?.ahead],
  );

  const conflicted = status?.conflicted ?? 0;
  const ahead = status?.ahead ?? 0;
  const behind = status?.behind ?? 0;
  const dirty = Boolean(status?.dirty);
  const statusTone =
    conflicted > 0
      ? "conflict"
      : dirty
        ? "dirty"
        : behind > 0
          ? "behind"
          : active
            ? "clean"
            : null;
  const statusTitle = [
    status?.branch ? `On ${status.branch}` : null,
    conflicted > 0 ? `${conflicted} conflict${conflicted === 1 ? "" : "s"}` : null,
    dirty && !conflicted ? "Uncommitted changes" : null,
    ahead > 0 ? `${ahead} ahead` : null,
    behind > 0 ? `${behind} behind` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className={cn("group relative", dragging && "opacity-40")}>
      <div
        title={statusTitle || repo.path}
        className={cn(
          "gm-tree-repo flex min-h-7 w-full items-center gap-0.5 rounded-[var(--radius-md)] py-0 ps-0.5 pe-0.5 text-start",
          active && "gm-tree-repo--active",
          !active && selected && "gm-tree-repo--selected",
        )}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setContextMenu({ x: event.clientX, y: event.clientY });
        }}
      >
        <span
          className="gm-tree-grip flex size-5 shrink-0 cursor-grab items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] opacity-0 transition-opacity hover:bg-[var(--color-bg-muted)] group-hover:opacity-70 focus-visible:opacity-100 active:cursor-grabbing"
          aria-label={`Drag ${repo.name}`}
          title={t("library.dragOntoFolder")}
          onPointerDown={onPointerDragStart}
        >
          <GripIcon />
        </span>
        {showCheckbox ? (
          <input
            type="checkbox"
            className="gm-tree-check"
            checked={selected}
            aria-label={`Select ${repo.name}`}
            onChange={onToggleSelect}
            onPointerDown={(event) => event.stopPropagation()}
          />
        ) : null}
        {/* Same width as the folder chevron, so icons line up at every level. */}
        <span className="w-[1.15rem] shrink-0" aria-hidden />
        <button
          type="button"
          className="min-w-0 flex-1 cursor-grab text-start active:cursor-grabbing"
          onClick={onOpen}
          onPointerDown={onPointerDragStart}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "gm-tree-icon relative",
                active ? "gm-tree-icon--repo-active" : "gm-tree-icon--muted",
              )}
            >
              <RepoIcon />
              {statusTone ? (
                <span
                  className={cn("gm-tree-status", `gm-tree-status--${statusTone}`)}
                  aria-hidden
                />
              ) : null}
            </span>
            <span className="min-w-0 flex-1 truncate text-caption font-medium leading-5 text-[var(--color-text)]">
              {repo.name}
            </span>
            {status?.branch ? (
              <span className="gm-tree-branch max-w-[6.5rem] shrink-0">
                <span className="truncate">{status.branch}</span>
              </span>
            ) : null}
            {behind > 0 || conflicted > 0 || ahead > 0 ? (
              <span className="flex shrink-0 items-center gap-1 text-micro tabular-nums">
                {ahead > 0 && behind === 0 ? (
                  <button
                    type="button"
                    className="gm-tree-sync inline-flex items-center gap-0.5 hover:text-[var(--color-accent)]"
                    title={`Push ${ahead}`}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onPush();
                    }}
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    {ahead}
                    <ArrowUpIcon />
                  </button>
                ) : null}
                {behind > 0 ? (
                  <button
                    type="button"
                    className="gm-tree-sync gm-tree-sync--behind inline-flex items-center gap-0.5 hover:text-[var(--color-accent)]"
                    title={`Pull ${behind}`}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onPull();
                    }}
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    {behind}
                    <ArrowDownIcon />
                  </button>
                ) : null}
                {conflicted > 0 ? (
                  <span className="gm-tree-conflict" title={`${conflicted} conflicts`}>
                    {conflicted}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        </button>
        <Dropdown
          label="⋯"
          ariaLabel={`Actions for ${repo.name}`}
          menuTitle={repo.name}
          menuSubtitle={t("library.repositoryKind")}
          className="gm-tree-more shrink-0"
          items={menuItems}
        />
      </div>
      <ContextMenu
        open={contextMenu !== null}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        items={menuItems}
        menuTitle={repo.name}
        menuSubtitle={t("library.repositoryKind")}
        onClose={() => setContextMenu(null)}
      />
    </li>
  );
});
