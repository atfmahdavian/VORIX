import { useMemo, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { StatusEntry } from "@gitmanager/shared-types";
import {
  Button,
  ContextMenu,
  Dialog,
  cn,
  type ContextMenuItem,
} from "@gitmanager/ui";
import {
  ignorePatternForExtension,
  ignorePatternForPath,
} from "@/lib/ignore-pattern";
import { isPathLocked } from "@/lib/locked-paths";
import type { FileChangeBucket, GroupedStatusEntries } from "@/lib/repository-status";

export interface FileChangeListProps {
  grouped: GroupedStatusEntries;
  selectedPath: string | null;
  onSelect: (path: string, bucket: FileChangeBucket) => void;
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onDiscardPaths: (paths: string[]) => void;
  onRequestDiscardAll: () => void;
  onResolveOurs?: (paths: string[]) => void;
  onResolveTheirs?: (paths: string[]) => void;
  onIgnorePaths?: (patterns: string[], paths: string[]) => void;
  onRevealPath?: (path: string) => void;
  onOpenPathInEditor?: (path: string) => void;
  /** Paths locked out of commits until unlocked. */
  lockedPaths?: string[];
  onLockPaths?: (paths: string[]) => void;
  onUnlockPaths?: (paths: string[]) => void;
  /** Open the .gitignore editor for this repository. */
  onEditGitignore?: () => void;
  busy?: boolean;
}

interface ChangeRow {
  path: string;
  entry: StatusEntry;
  staged: boolean;
  unstaged: boolean;
  untracked: boolean;
  conflicted: boolean;
}

type ContextState = {
  x: number;
  y: number;
  row: ChangeRow;
};

function buildRows(grouped: GroupedStatusEntries): ChangeRow[] {
  const byPath = new Map<string, ChangeRow>();

  const touch = (entry: StatusEntry, patch: Partial<ChangeRow>) => {
    const existing = byPath.get(entry.path);
    if (existing) {
      Object.assign(existing, patch);
      return;
    }
    byPath.set(entry.path, {
      path: entry.path,
      entry,
      staged: false,
      unstaged: false,
      untracked: false,
      conflicted: false,
      ...patch,
    });
  };

  for (const entry of grouped.conflicted) touch(entry, { conflicted: true, entry });
  for (const entry of grouped.staged) touch(entry, { staged: true, entry });
  for (const entry of grouped.unstaged) touch(entry, { unstaged: true, entry });
  for (const entry of grouped.untracked) touch(entry, { untracked: true, entry });

  const rows = [...byPath.values()];
  rows.sort((a, b) => {
    const rank = (row: ChangeRow) =>
      row.conflicted ? 0 : row.untracked ? 2 : row.staged && !row.unstaged ? 3 : 1;
    const delta = rank(a) - rank(b);
    if (delta !== 0) return delta;
    return a.path.localeCompare(b.path);
  });
  return rows;
}

function preferredBucket(row: ChangeRow): FileChangeBucket {
  if (row.conflicted) return "conflicted";
  if (row.untracked) return "untracked";
  if (row.unstaged) return "unstaged";
  return "staged";
}

function fileLabel(path: string): { name: string; dir: string | null } {
  const normalized = path.replace(/\\/g, "/");
  const slash = normalized.lastIndexOf("/");
  if (slash < 0) return { name: normalized, dir: null };
  return {
    name: normalized.slice(slash + 1),
    dir: normalized.slice(0, slash),
  };
}

export function FileChangeList({
  grouped,
  selectedPath,
  onSelect,
  onStage,
  onStageAll,
  onUnstage,
  onUnstageAll,
  onDiscardPaths,
  onRequestDiscardAll,
  onResolveOurs,
  onResolveTheirs,
  onIgnorePaths,
  onRevealPath,
  onOpenPathInEditor,
  lockedPaths = [],
  onLockPaths,
  onUnlockPaths,
  onEditGitignore,
  busy,
}: FileChangeListProps) {
  const { t } = useTranslation();
  const [resolvePath, setResolvePath] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextState | null>(null);
  const [lockedOpen, setLockedOpen] = useState(false);
  const lockedSet = useMemo(() => new Set(lockedPaths), [lockedPaths]);
  const rows = useMemo(() => buildRows(grouped), [grouped]);
  const unlockedRows = useMemo(
    () => rows.filter((row) => !isPathLocked(lockedSet, row.path)),
    [rows, lockedSet],
  );
  const lockedRows = useMemo(
    () => rows.filter((row) => isPathLocked(lockedSet, row.path)),
    [rows, lockedSet],
  );
  const conflictCount = unlockedRows.filter((row) => row.conflicted).length;
  const pendingCount = unlockedRows.filter(
    (row) => !row.conflicted && (row.unstaged || row.untracked),
  ).length;
  const includedCount = unlockedRows.filter(
    (row) => row.staged && !row.conflicted,
  ).length;

  const contextItems = useMemo((): ContextMenuItem[] => {
    if (!contextMenu) return [];
    const { row } = contextMenu;
    const locked = isPathLocked(lockedSet, row.path);
    const included = row.staged && !row.conflicted;
    const partial = row.staged && row.unstaged;
    const { name } = fileLabel(row.path);
    const extensionPattern = ignorePatternForExtension(row.path);
    const items: ContextMenuItem[] = [];

    if (!row.conflicted && !locked) {
      if (included || partial) {
        items.push({
          id: "exclude",
          label: t("files.excludeFromCommit"),
          hint: t("files.unstageFile"),
          onSelect: () => onUnstage([row.path]),
        });
      } else {
        items.push({
          id: "include",
          label: t("files.includeInCommit"),
          hint: t("files.stageFile"),
          onSelect: () => onStage([row.path]),
        });
      }
    }

    if (onLockPaths && onUnlockPaths && !row.conflicted) {
      items.push(
        locked
          ? {
              id: "unlock",
              label: t("files.unlockForCommit"),
              hint: t("files.unlockHint"),
              separatorBefore: true,
              onSelect: () => onUnlockPaths([row.path]),
            }
          : {
              id: "lock",
              label: t("files.lockFromCommit"),
              hint: t("files.lockHint"),
              separatorBefore: true,
              onSelect: () => onLockPaths([row.path]),
            },
      );
    }

    if (row.conflicted) {
      if (onResolveOurs) {
        items.push({
          id: "ours",
          label: t("files.useOurs"),
          hint: t("files.keepOurs"),
          separatorBefore: items.length > 0,
          onSelect: () => onResolveOurs([row.path]),
        });
      }
      if (onResolveTheirs) {
        items.push({
          id: "theirs",
          label: t("files.useTheirs"),
          hint: t("files.takeTheirs"),
          separatorBefore: !onResolveOurs && items.length > 0,
          onSelect: () => onResolveTheirs([row.path]),
        });
      }
    }

    if (!row.conflicted && (row.unstaged || row.untracked)) {
      items.push({
        id: "discard",
        label: row.untracked ? t("files.deleteFile") : t("files.discardChanges"),
        hint: row.untracked ? t("files.removeUntracked") : t("files.restoreHead"),
        danger: true,
        separatorBefore: true,
        onSelect: () => onDiscardPaths([row.path]),
      });
    }

    if (onIgnorePaths && !row.conflicted) {
      items.push({
        id: "ignore-file",
        label: t("files.ignoreFile", { name }),
        hint: t("files.addToGitignore"),
        separatorBefore: true,
        onSelect: () =>
          onIgnorePaths([ignorePatternForPath(row.path)], [row.path]),
      });
      if (extensionPattern && extensionPattern !== name) {
        items.push({
          id: "ignore-ext",
          label: t("files.ignoreAllExt", { pattern: extensionPattern }),
          hint: t("files.addExtRule"),
          onSelect: () => onIgnorePaths([extensionPattern], [row.path]),
        });
      }
    }

    items.push({
      id: "copy-path",
      label: t("files.copyPath"),
      hint: t("files.relativePath"),
      separatorBefore: true,
      onSelect: () => {
        void navigator.clipboard.writeText(row.path);
      },
    });
    items.push({
      id: "copy-name",
      label: t("files.copyFileName"),
      onSelect: () => {
        void navigator.clipboard.writeText(name);
      },
    });

    if (onRevealPath) {
      items.push({
        id: "reveal",
        label: t("files.revealInFinder"),
        hint: t("files.showOnDisk"),
        separatorBefore: true,
        onSelect: () => onRevealPath(row.path),
      });
    }
    if (onOpenPathInEditor) {
      items.push({
        id: "editor",
        label: t("files.openInEditor"),
        onSelect: () => onOpenPathInEditor(row.path),
      });
    }

    return items;
  }, [
    contextMenu,
    t,
    lockedSet,
    onDiscardPaths,
    onIgnorePaths,
    onLockPaths,
    onOpenPathInEditor,
    onResolveOurs,
    onResolveTheirs,
    onRevealPath,
    onStage,
    onUnlockPaths,
    onUnstage,
  ]);

  if (rows.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-4 text-center">
        <p className="text-sm font-medium text-[var(--color-text)]">
          {t("files.noLocalChanges")}
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {t("files.noLocalChangesDesc")}
        </p>
      </div>
    );
  }

  const selectableRows = unlockedRows.filter((row) => !row.conflicted);
  const allIncluded =
    selectableRows.length > 0 &&
    selectableRows.every((row) => row.staged && !row.unstaged && !row.untracked);
  const noneIncluded = includedCount === 0;
  const excludedCount = Math.max(0, selectableRows.length - includedCount);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-[var(--color-border)] px-2.5 py-2">
        <div className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-3.5 shrink-0 accent-[var(--color-accent)]"
              checked={allIncluded}
              ref={(node) => {
                if (node) {
                  node.indeterminate = !allIncluded && !noneIncluded && conflictCount === 0;
                }
              }}
              disabled={busy || conflictCount > 0 || selectableRows.length === 0}
              aria-label={allIncluded ? t("files.excludeAll") : t("files.includeAll")}
              title={
                allIncluded ? t("files.uncheckAllHint") : t("files.checkAllHint")
              }
              onChange={() => {
                if (allIncluded || (includedCount > 0 && pendingCount === 0)) onUnstageAll();
                else onStageAll();
              }}
            />
            <span className="min-w-0">
              <span className="block text-caption font-semibold text-[var(--color-text)]">
                {t("files.selectForCommit")}
              </span>
              <span className="block truncate text-micro text-[var(--color-text-subtle)]">
                {includedCount > 0
                  ? t("files.willCommit", { count: includedCount })
                  : t("files.nothingSelected")}
                {excludedCount > 0
                  ? ` · ${t("files.skipped", { count: excludedCount })}`
                  : ""}
                {lockedRows.length > 0
                  ? ` · ${t("files.lockedCount", { count: lockedRows.length })}`
                  : ""}
              </span>
            </span>
          </label>
          {onEditGitignore ? (
            <button
              type="button"
              className="shrink-0 forge-mono text-micro text-[var(--color-text-subtle)] hover:text-[var(--color-accent)]"
              title={t("files.editGitignoreTitle")}
              onClick={onEditGitignore}
            >
              .gitignore
            </button>
          ) : null}
          {pendingCount > 0 && conflictCount === 0 ? (
            <button
              type="button"
              className="shrink-0 text-micro font-medium text-[var(--color-accent)] hover:underline disabled:opacity-40"
              disabled={busy}
              onClick={onStageAll}
            >
              {t("files.selectAll")}
            </button>
          ) : includedCount > 0 ? (
            <button
              type="button"
              className="shrink-0 text-micro font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:underline disabled:opacity-40"
              disabled={busy}
              onClick={onUnstageAll}
            >
              {t("common.clear")}
            </button>
          ) : null}
        </div>
        {pendingCount > 0 && conflictCount === 0 ? (
          <div className="mt-1.5 flex justify-end">
            <button
              type="button"
              className="text-micro text-[var(--color-text-subtle)] hover:text-[var(--color-danger)] hover:underline disabled:opacity-40"
              disabled={busy}
              onClick={onRequestDiscardAll}
            >
              {t("files.discardUnselected")}
            </button>
          </div>
        ) : null}
      </div>

      {conflictCount > 0 ? (
        <div className="mx-2 mt-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] px-3 py-2">
          <p className="text-xs font-semibold text-[var(--color-danger)]">
            {t("files.conflicts", { count: conflictCount })}
          </p>
          <p className="mt-0.5 text-micro leading-relaxed text-[var(--color-text-muted)]">
            {t("files.conflictsHint")}
          </p>
        </div>
      ) : null}

      <div className="forge-scroll min-h-0 flex-1 overflow-auto">
        <ul className="py-1">
          {unlockedRows.map((row) => (
            <ChangeRowItem
              key={row.path}
              row={row}
              selectedPath={selectedPath}
              busy={busy}
              locked={false}
              onSelect={onSelect}
              onStage={onStage}
              onUnstage={onUnstage}
              onDiscardPaths={onDiscardPaths}
              onLockPaths={onLockPaths}
              onResolveClick={() => setResolvePath(row.path)}
              onContextMenu={(event, next) => {
                event.preventDefault();
                onSelect(next.path, preferredBucket(next));
                setContextMenu({
                  x: event.clientX,
                  y: event.clientY,
                  row: next,
                });
              }}
            />
          ))}
        </ul>

        {lockedRows.length > 0 ? (
          <div className="border-t border-[var(--color-border)]">
            <div className="flex items-start justify-between gap-2 px-2.5 py-2 hover:bg-[var(--color-bg-subtle)]">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-start gap-1.5 text-start"
                onClick={() => setLockedOpen((value) => !value)}
                title={t("files.lockedTitleHint")}
              >
                <span className="mt-0.5 shrink-0 text-[var(--color-text-subtle)]">
                  <LockGlyph />
                </span>
                <span className="min-w-0">
                  <span className="block text-micro font-semibold text-[var(--color-text)]">
                    {t("files.lockedFiles")}
                  </span>
                  <span className="block truncate text-micro text-[var(--color-text-muted)]">
                    {t("files.lockedBody", {
                      count: lockedRows.length,
                      action: lockedOpen ? t("files.hide") : t("files.showList"),
                    })}
                  </span>
                </span>
              </button>
              {onUnlockPaths ? (
                <button
                  type="button"
                  className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-1.5 py-0.5 text-micro font-medium text-[var(--color-text-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                  disabled={busy}
                  onClick={() => onUnlockPaths(lockedPaths)}
                >
                  {t("files.unlockAll")}
                </button>
              ) : null}
            </div>
            {lockedOpen ? (
              <ul className="pb-1">
                {lockedRows.map((row) => (
                  <ChangeRowItem
                    key={row.path}
                    row={row}
                    selectedPath={selectedPath}
                    busy={busy}
                    locked
                    onSelect={onSelect}
                    onStage={onStage}
                    onUnstage={onUnstage}
                    onDiscardPaths={onDiscardPaths}
                    onUnlockPaths={onUnlockPaths}
                    onResolveClick={() => setResolvePath(row.path)}
                    onContextMenu={(event, next) => {
                      event.preventDefault();
                      onSelect(next.path, preferredBucket(next));
                      setContextMenu({
                        x: event.clientX,
                        y: event.clientY,
                        row: next,
                      });
                    }}
                  />
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <ContextMenu
        open={contextMenu !== null}
        x={contextMenu?.x ?? 0}
        y={contextMenu?.y ?? 0}
        items={contextItems}
        menuTitle={contextMenu ? fileLabel(contextMenu.row.path).name : undefined}
        menuSubtitle={contextMenu?.row.path}
        onClose={() => setContextMenu(null)}
      />

      <Dialog
        open={resolvePath !== null}
        title={t("files.resolveTitle")}
        description={
          resolvePath ? t("files.resolveDesc", { path: resolvePath }) : undefined
        }
        onClose={() => setResolvePath(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolvePath(null)}>
              {t("common.cancel")}
            </Button>
            {onResolveOurs ? (
              <Button
                variant="secondary"
                onClick={() => {
                  if (resolvePath) onResolveOurs([resolvePath]);
                  setResolvePath(null);
                }}
              >
                {t("files.useOurs")}
              </Button>
            ) : null}
            {onResolveTheirs ? (
              <Button
                variant="secondary"
                onClick={() => {
                  if (resolvePath) onResolveTheirs([resolvePath]);
                  setResolvePath(null);
                }}
              >
                {t("files.useTheirs")}
              </Button>
            ) : null}
            <Button
              onClick={() => {
                if (resolvePath) onStage([resolvePath]);
                setResolvePath(null);
              }}
            >
              {t("files.stageCurrent")}
            </Button>
          </>
        }
      />
    </div>
  );
}

function ChangeRowItem({
  row,
  selectedPath,
  busy,
  locked,
  onSelect,
  onStage,
  onUnstage,
  onDiscardPaths,
  onLockPaths,
  onUnlockPaths,
  onResolveClick,
  onContextMenu,
}: {
  row: ChangeRow;
  selectedPath: string | null;
  busy?: boolean;
  locked: boolean;
  onSelect: (path: string, bucket: FileChangeBucket) => void;
  onStage: (paths: string[]) => void;
  onUnstage: (paths: string[]) => void;
  onDiscardPaths: (paths: string[]) => void;
  onLockPaths?: (paths: string[]) => void;
  onUnlockPaths?: (paths: string[]) => void;
  onResolveClick: () => void;
  onContextMenu: (event: ReactMouseEvent, row: ChangeRow) => void;
}) {
  const { t } = useTranslation();
  const { name, dir } = fileLabel(row.path);
  const active = selectedPath === row.path;
  const included = row.staged && !row.conflicted;
  const partial = row.staged && row.unstaged;

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-2 px-2.5 py-1.5",
          active ? "bg-[var(--color-selection)]" : "hover:bg-[var(--color-bg-subtle)]",
          locked && "opacity-80",
          !locked && !row.conflicted && !included && "opacity-70",
        )}
        onContextMenu={(event) => onContextMenu(event, row)}
      >
        {row.conflicted ? (
          <span
            className="flex size-3.5 shrink-0 items-center justify-center text-micro font-bold text-[var(--color-danger)]"
            title={t("files.conflict")}
            aria-hidden
          >
            !
          </span>
        ) : locked ? (
          <span
            className="flex size-3.5 shrink-0 items-center justify-center text-[var(--color-warning)]"
            title={t("files.lockedFromCommit")}
            aria-hidden
          >
            <LockGlyph />
          </span>
        ) : (
          <input
            type="checkbox"
            className="size-3.5 shrink-0 accent-[var(--color-accent)]"
            checked={included && !partial}
            ref={(node) => {
              if (node) node.indeterminate = partial;
            }}
            disabled={busy}
            aria-label={
              included
                ? t("files.excludeFromCommit")
                : t("files.includeInCommit")
            }
            title={
              included
                ? partial
                  ? t("files.partialHint")
                  : t("files.includedHint")
                : t("files.notIncludedHint")
            }
            onChange={() => {
              if (included || partial) onUnstage([row.path]);
              else onStage([row.path]);
            }}
            onClick={(event) => event.stopPropagation()}
          />
        )}
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
          onClick={() => onSelect(row.path, preferredBucket(row))}
        >
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block truncate text-caption",
                locked
                  ? "text-[var(--color-text-muted)]"
                  : included
                    ? "font-medium text-[var(--color-text)]"
                    : "text-[var(--color-text-muted)]",
              )}
            >
              {name}
            </span>
            {dir ? (
              <span className="block truncate forge-mono text-micro text-[var(--color-text-subtle)]">
                {dir}
              </span>
            ) : null}
          </span>
          <span
            className={cn(
              "hidden shrink-0 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro font-medium sm:inline",
              locked
                ? "bg-[color-mix(in_srgb,var(--color-warning)_14%,transparent)] text-[var(--color-warning)]"
                : included
                  ? "bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-accent)]"
                  : row.conflicted
                    ? "bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] text-[var(--color-danger)]"
                    : "bg-[var(--color-bg-muted)] text-[var(--color-text-subtle)]",
            )}
          >
            {locked
              ? t("files.statusLocked")
              : row.conflicted
                ? t("files.statusConflict")
                : partial
                  ? t("files.statusPartial")
                  : included
                    ? t("files.statusCommit")
                    : t("files.statusSkip")}
          </span>
          <StatusMark
            xy={row.entry.xy}
            conflicted={row.conflicted}
            untracked={row.untracked}
            partial={partial}
          />
        </button>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          {locked && onUnlockPaths ? (
            <button
              type="button"
              className="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro text-[var(--color-accent)] hover:bg-[var(--color-bg-muted)] disabled:opacity-40"
              disabled={busy}
              title={t("files.unlockForCommit")}
              onClick={() => onUnlockPaths([row.path])}
            >
              {t("files.unlock")}
            </button>
          ) : null}
          {!locked && onLockPaths && !row.conflicted ? (
            <button
              type="button"
              className="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-warning)] disabled:opacity-40"
              disabled={busy}
              title={t("files.lockTitle")}
              onClick={() => onLockPaths([row.path])}
            >
              {t("files.lock")}
            </button>
          ) : null}
          {row.conflicted ? (
            <button
              type="button"
              className="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro text-[var(--color-text-muted)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text)] disabled:opacity-40"
              disabled={busy}
              onClick={onResolveClick}
            >
              {t("files.resolve")}
            </button>
          ) : !locked && row.unstaged && !row.untracked ? (
            <button
              type="button"
              className="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-danger)] disabled:opacity-40"
              disabled={busy}
              title={t("files.discardTitle")}
              onClick={() => onDiscardPaths([row.path])}
            >
              {t("files.discard")}
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function LockGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <rect
        x="2.5"
        y="5.5"
        width="7"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M4 5.5V4a2 2 0 0 1 4 0v1.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StatusMark({
  xy,
  conflicted,
  untracked,
  partial,
}: {
  xy: string;
  conflicted?: boolean;
  untracked?: boolean;
  partial?: boolean;
}) {
  const { t } = useTranslation();
  if (conflicted) {
    return (
      <span
        className="w-4 shrink-0 text-center forge-mono text-micro font-semibold text-[var(--color-danger)]"
        title={t("files.conflict")}
      >
        U
      </span>
    );
  }
  if (untracked) {
    return (
      <span
        className="w-4 shrink-0 text-center forge-mono text-micro font-semibold text-[var(--color-success)]"
        title={t("files.newFile")}
      >
        A
      </span>
    );
  }
  const code = xy.trim().replace(".", "") || xy.trim() || "M";
  const letter = code.slice(-1);
  const tone =
    letter === "A"
      ? "text-[var(--color-success)]"
      : letter === "D"
        ? "text-[var(--color-danger)]"
        : "text-[var(--color-warning)]";
  const label =
    letter === "A"
      ? t("files.added")
      : letter === "D"
        ? t("files.deleted")
        : letter === "R"
          ? t("files.renamed")
          : partial
            ? t("files.partiallyStaged")
            : t("files.modified");
  return (
    <span
      className={cn("w-4 shrink-0 text-center forge-mono text-micro font-medium", tone)}
      title={label}
      aria-label={label}
    >
      {letter}
    </span>
  );
}
