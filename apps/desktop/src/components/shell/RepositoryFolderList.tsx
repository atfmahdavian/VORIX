import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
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
  } | null;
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
  const dragRef = useRef<PointerDragState | null>(null);
  const suppressClickRef = useRef(false);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [pointerDrag, setPointerDrag] = useState<PointerDragState | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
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
    const options: { id: string | null; label: string }[] = [
      { id: null, label: "No folder (root)" },
    ];
    const walk = (parentId: string | null, depth: number) => {
      for (const group of byParent.get(parentId) ?? []) {
        options.push({
          id: group.id,
          label: `${"— ".repeat(depth)}${group.name}`,
        });
        walk(group.id, depth + 1);
      }
    };
    walk(null, 0);
    return options;
  }, [byParent]);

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
      const label =
        parentId === null
          ? "Moved to root"
          : `Moved to ${groups.find((g) => g.id === parentId)?.name ?? "folder"}`;
      showFeedback("success", label);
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
      if (active && !current.active) {
        suppressClickRef.current = true;
      }
      const next: PointerDragState = {
        ...current,
        active,
        x: event.clientX,
        y: event.clientY,
      };
      dragRef.current = next;
      setPointerDrag(next);
      if (active) {
        setDropTarget(readDropTarget(event.clientX, event.clientY));
      }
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
    const state: PointerDragState = {
      item,
      x: event.clientX,
      y: event.clientY,
      active: false,
      originX: event.clientX,
      originY: event.clientY,
    };
    dragRef.current = state;
    setPointerDrag(state);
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

  const draggingId = pointerDrag?.active ? pointerDrag.item.id : null;

  const renderRepos = (groupId: string | null) =>
    (reposByGroup.get(groupId) ?? []).map((repo) => (
      <RepoRow
        key={repo.id}
        repo={repo}
        active={repo.id === activeRepositoryId}
        selected={selected.has(repo.id)}
        dragging={draggingId === repo.id}
        status={repo.id === activeRepositoryId ? activeStatus : null}
        onToggleSelect={() => toggleSelected(repo.id)}
        onOpen={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          onOpen(repo.id);
        }}
        onMove={() => openMoveDialog([repo.id])}
        onUnregister={() => onUnregister(repo.id)}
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
      return (
        <li key={group.id}>
          <div
            {...{ [DROP_ATTR]: group.id }}
            className={cn(
              "gm-tree-folder group flex min-h-9 items-center gap-0.5 rounded-[var(--radius-md)] py-0.5 pr-0.5 pl-0.5",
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
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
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
                  id: "sub",
                  label: "New subfolder",
                  hint: "Nested group",
                  icon: <MenuSubfolderIcon />,
                  separatorBefore: true,
                  onSelect: () => {
                    setFolderName("");
                    setFolderDialog({ mode: "create", parentId: group.id });
                    setCollapsed((current) => ({ ...current, [group.id]: false }));
                  },
                },
                {
                  id: "rename",
                  label: "Rename",
                  icon: <MenuRenameIcon />,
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
                  hint: "Repos stay on disk",
                  icon: <MenuRemoveIcon />,
                  danger: true,
                  separatorBefore: true,
                  onSelect: () => setDeleteGroupId(group.id),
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

  return (
    <div className="relative space-y-2">
      <div className="gm-tree-toolbar flex items-center justify-between gap-2 px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="gm-tree-icon gm-tree-icon--brand">
            <TreeHeaderIcon />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-accent)]">
              Library tree
            </p>
            <p className="truncate text-[10px] text-[var(--color-text-subtle)]">
              Drag repos onto folders
            </p>
          </div>
        </div>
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

      {hasRepos ? (
        <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_70%,transparent)] px-1.5 py-1.5">
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy || busy || !workspaceId || selectedCount === 0}
              onClick={() => openMoveDialog([...selected])}
            >
              Move {selectedCount || ""}
            </Button>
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
                <span className="text-[var(--color-neon)]">{selectedCount} selected</span>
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
          moveDialog && moveDialog.repositoryIds.length > 1
            ? `Move ${moveDialog.repositoryIds.length} repositories`
            : "Move repository"
        }
        description="Local folders only — any repository can be moved, regardless of its remote URL."
        onClose={() => setMoveDialog(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMoveDialog(null)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                if (!moveDialog) return;
                void moveItems(moveDialog.repositoryIds, null, moveDialog.targetId);
              }}
            >
              Move
            </Button>
          </>
        }
      >
        <div className="max-h-56 space-y-1 overflow-auto forge-scroll">
          {folderOptions.map((option) => {
            const active = (moveDialog?.targetId ?? null) === option.id;
            return (
              <button
                key={option.id ?? "root"}
                type="button"
                className={cn(
                  "flex w-full rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left text-xs",
                  active
                    ? "bg-[var(--color-selection)] text-[var(--color-text)]"
                    : "text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)]",
                )}
                onClick={() =>
                  setMoveDialog((current) =>
                    current ? { ...current, targetId: option.id } : current,
                  )
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {groups.length === 0 ? (
          <p className="mt-2 text-[11px] text-[var(--color-text-subtle)]">
            No folders yet. Create one with New folder, then drag repositories into it.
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
    </div>
  );
}

function RepoRow({
  repo,
  active,
  selected,
  dragging,
  status,
  onToggleSelect,
  onOpen,
  onMove,
  onUnregister,
  onPointerDragStart,
}: {
  repo: Repository;
  active: boolean;
  selected: boolean;
  dragging: boolean;
  status: RepositoryFolderListProps["activeStatus"];
  onToggleSelect: () => void;
  onOpen: () => void;
  onMove: () => void;
  onUnregister: () => void;
  onPointerDragStart: (event: ReactPointerEvent) => void;
}) {
  return (
    <li className={cn("group relative", dragging && "opacity-40")}>
      <div
        title={`${repo.path} — drag to move between local folders`}
        className={cn(
          "gm-tree-repo flex w-full items-center gap-1 rounded-[var(--radius-md)] py-1.5 pl-1 pr-7 text-left",
          active && "gm-tree-repo--active",
          !active && selected && "gm-tree-repo--selected",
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
        <input
          type="checkbox"
          className="size-3.5 shrink-0 accent-[var(--color-accent)]"
          checked={selected}
          aria-label={`Select ${repo.name}`}
          onChange={onToggleSelect}
          onPointerDown={(event) => event.stopPropagation()}
        />
        <button
          type="button"
          className="min-w-0 flex-1 cursor-grab text-left active:cursor-grabbing"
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
                  status?.dirty
                    ? "gm-tree-status--dirty"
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
                    <span className="gm-tree-sync inline-flex items-center gap-0.5">
                      {status.ahead}
                      <ArrowUpIcon />
                    </span>
                  ) : null}
                  {status.behind > 0 ? (
                    <span className="gm-tree-sync inline-flex items-center gap-0.5">
                      {status.behind}
                      <ArrowDownIcon />
                    </span>
                  ) : null}
                  {status.dirty ? <span className="gm-tree-dirty">dirty</span> : null}
                </span>
              ) : null}
            </span>
          </span>
        </button>
      </div>
      <div className="gm-tree-more absolute right-1 top-1/2 -translate-y-1/2">
        <Dropdown
          label="⋯"
          ariaLabel={`Actions for ${repo.name}`}
          menuTitle={repo.name}
          menuSubtitle="Repository"
          items={[
            {
              id: "open",
              label: "Open",
              hint: "Focus this repository",
              icon: <MenuOpenIcon />,
              onSelect: onOpen,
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
              label: "Remove from Helix",
              hint: "Leaves files on disk",
              icon: <MenuRemoveIcon />,
              danger: true,
              separatorBefore: true,
              onSelect: onUnregister,
            },
          ]}
        />
      </div>
    </li>
  );
}
