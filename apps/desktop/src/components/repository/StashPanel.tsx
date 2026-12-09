import { useEffect, useMemo, useState } from "react";
import type { StashEntry } from "@gitmanager/shared-types";
import { Button, Dialog, Dropdown, Input, cn } from "@gitmanager/ui";
import { formatDualCalendarDate } from "@/lib/commit-date";
import {
  ALL_FILTER,
  INBOX_SPACE_ID,
  PINNED_FILTER,
  addStashSpace,
  getStashMeta,
  readStashSpaceStore,
  removeStashSpace,
  stashMetaKey,
  upsertStashMeta,
  type StashSpaceStore,
} from "@/lib/stash-spaces";

export type StashCreateOptions = {
  spaceId: string | null;
  pin?: boolean;
};

export interface StashPanelProps {
  repositoryId: string | null;
  stashes: StashEntry[];
  loading?: boolean;
  busy?: boolean;
  canStash: boolean;
  currentBranch?: string | null;
  onStash: (message: string, options?: StashCreateOptions) => void;
  onApply: (stashRef: string) => void;
  onPop: (stashRef: string) => void;
  onDrop: (stashRef: string) => void;
}

export function StashPanel({
  repositoryId,
  stashes,
  loading = false,
  busy = false,
  canStash,
  currentBranch = null,
  onStash,
  onApply,
  onPop,
  onDrop,
}: StashPanelProps) {
  const [message, setMessage] = useState("");
  const [dropTarget, setDropTarget] = useState<StashEntry | null>(null);
  const [expanded, setExpanded] = useState(stashes.length > 0);
  const [filter, setFilter] = useState<string>(ALL_FILTER);
  const [targetSpaceId, setTargetSpaceId] = useState<string | null>(null);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [creatingSpace, setCreatingSpace] = useState(false);
  const [store, setStore] = useState<StashSpaceStore>(() =>
    readStashSpaceStore(repositoryId ?? ""),
  );

  useEffect(() => {
    setStore(readStashSpaceStore(repositoryId ?? ""));
    setFilter(ALL_FILTER);
    setTargetSpaceId(null);
  }, [repositoryId]);

  useEffect(() => {
    setStore(readStashSpaceStore(repositoryId ?? ""));
  }, [repositoryId, stashes]);

  const refreshStore = () => {
    setStore(readStashSpaceStore(repositoryId ?? ""));
  };

  const enriched = useMemo(() => {
    return stashes.map((stash) => {
      const key = stashMetaKey(stash);
      const meta = getStashMeta(store, key);
      return { stash, key, meta };
    });
  }, [stashes, store]);

  const spaceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set(INBOX_SPACE_ID, 0);
    for (const space of store.spaces) counts.set(space.id, 0);
    let pinned = 0;
    for (const row of enriched) {
      if (row.meta.pinned) pinned += 1;
      const spaceId = row.meta.spaceId ?? INBOX_SPACE_ID;
      counts.set(spaceId, (counts.get(spaceId) ?? 0) + 1);
    }
    return { counts, pinned };
  }, [enriched, store.spaces]);

  const visible = useMemo(() => {
    let rows = enriched;
    if (filter === PINNED_FILTER) {
      rows = rows.filter((row) => row.meta.pinned);
    } else if (filter === INBOX_SPACE_ID) {
      rows = rows.filter((row) => !row.meta.spaceId);
    } else if (filter !== ALL_FILTER) {
      rows = rows.filter((row) => row.meta.spaceId === filter);
    }
    return [...rows].sort((a, b) => {
      if (a.meta.pinned !== b.meta.pinned) return a.meta.pinned ? -1 : 1;
      return a.stash.index - b.stash.index;
    });
  }, [enriched, filter]);

  const showDetails = expanded || stashes.length > 0 || message.length > 0;
  const targetSpaceLabel =
    targetSpaceId === null
      ? "Inbox"
      : store.spaces.find((space) => space.id === targetSpaceId)?.name ?? "Inbox";

  const createStash = () => {
    onStash(message.trim(), {
      spaceId: targetSpaceId,
      pin: false,
    });
    setMessage("");
    setExpanded(true);
    setFilter(targetSpaceId ?? INBOX_SPACE_ID);
  };

  const mutateMeta = (
    stash: StashEntry,
    patch: Parameters<typeof upsertStashMeta>[2],
  ) => {
    if (!repositoryId) return;
    setStore(upsertStashMeta(repositoryId, stashMetaKey(stash), patch));
  };

  return (
    <div className="flex min-h-0 flex-col border-t border-[var(--color-border)]">
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 py-1.5">
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={showDetails}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            Stash spaces{stashes.length > 0 ? ` · ${stashes.length}` : ""}
          </p>
          <p className="truncate text-[10px] text-[var(--color-text-subtle)]">
            {loading
              ? "Loading…"
              : stashes.length === 0
                ? "Named shelves GH Desktop doesn’t have"
                : `${spaceCounts.pinned} pinned · ${store.spaces.length} spaces`}
          </p>
        </button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !canStash}
          title={
            canStash
              ? `Stash into ${targetSpaceLabel}`
              : "Nothing to stash"
          }
          onClick={createStash}
        >
          Stash
        </Button>
      </div>

      {showDetails ? (
        <div className="space-y-2 px-2 pb-2">
          <div className="flex flex-wrap gap-1">
            <FilterChip
              active={filter === ALL_FILTER}
              label={`All ${stashes.length}`}
              onClick={() => setFilter(ALL_FILTER)}
            />
            <FilterChip
              active={filter === PINNED_FILTER}
              label={`Pinned ${spaceCounts.pinned}`}
              onClick={() => setFilter(PINNED_FILTER)}
            />
            <FilterChip
              active={filter === INBOX_SPACE_ID}
              label={`Inbox ${spaceCounts.counts.get(INBOX_SPACE_ID) ?? 0}`}
              onClick={() => setFilter(INBOX_SPACE_ID)}
            />
            {store.spaces.map((space) => (
              <FilterChip
                key={space.id}
                active={filter === space.id}
                label={`${space.name} ${spaceCounts.counts.get(space.id) ?? 0}`}
                onClick={() => setFilter(space.id)}
                onRemove={
                  repositoryId
                    ? () => {
                        setStore(removeStashSpace(repositoryId, space.id));
                        if (filter === space.id) setFilter(ALL_FILTER);
                        if (targetSpaceId === space.id) setTargetSpaceId(null);
                      }
                    : undefined
                }
              />
            ))}
            <button
              type="button"
              className="rounded-full border border-dashed border-[var(--color-border)] px-2 py-0.5 text-[10px] text-[var(--color-text-subtle)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              onClick={() => setCreatingSpace((value) => !value)}
            >
              + Space
            </button>
          </div>

          {creatingSpace ? (
            <div className="flex items-center gap-1.5">
              <Input
                placeholder="Space name (hotfix, review…)"
                value={newSpaceName}
                onChange={(event) => setNewSpaceName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || !repositoryId) return;
                  event.preventDefault();
                  const next = addStashSpace(repositoryId, newSpaceName);
                  setStore(next);
                  const created = next.spaces.at(-1);
                  if (created) {
                    setFilter(created.id);
                    setTargetSpaceId(created.id);
                  }
                  setNewSpaceName("");
                  setCreatingSpace(false);
                }}
              />
              <Button
                size="sm"
                disabled={!repositoryId || !newSpaceName.trim()}
                onClick={() => {
                  if (!repositoryId) return;
                  const next = addStashSpace(repositoryId, newSpaceName);
                  setStore(next);
                  const created = next.spaces.at(-1);
                  if (created) {
                    setFilter(created.id);
                    setTargetSpaceId(created.id);
                  }
                  setNewSpaceName("");
                  setCreatingSpace(false);
                }}
              >
                Add
              </Button>
            </div>
          ) : null}

          <div className="flex items-center gap-1.5">
            <Input
              className="min-w-0 flex-1"
              placeholder="Optional stash message…"
              value={message}
              disabled={busy || !canStash}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && canStash && !busy) {
                  event.preventDefault();
                  createStash();
                }
              }}
            />
            <Dropdown
              label={targetSpaceLabel}
              ariaLabel="Stash destination space"
              align="end"
              items={[
                {
                  id: "inbox",
                  label: "Inbox",
                  hint: "Default shelf",
                  onSelect: () => setTargetSpaceId(null),
                },
                ...store.spaces.map((space) => ({
                  id: space.id,
                  label: space.name,
                  onSelect: () => setTargetSpaceId(space.id),
                })),
              ]}
            />
          </div>
          {currentBranch ? (
            <p className="text-[10px] text-[var(--color-text-subtle)]">
              Current branch{" "}
              <span className="font-medium text-[var(--color-text-muted)]">
                {currentBranch}
              </span>
              {" · "}spaces stay local to this repo
            </p>
          ) : null}
        </div>
      ) : null}

      {showDetails && stashes.length > 0 ? (
        <ul className="forge-scroll max-h-56 min-h-0 overflow-auto border-t border-[var(--color-border)]">
          {visible.length === 0 ? (
            <li className="px-2.5 py-3 text-[11px] text-[var(--color-text-subtle)]">
              No stashes in this space yet.
            </li>
          ) : (
            visible.map(({ stash, meta }) => {
              const dates = stash.createdAt
                ? formatDualCalendarDate(stash.createdAt)
                : null;
              const spaceName =
                meta.spaceId == null
                  ? "Inbox"
                  : store.spaces.find((space) => space.id === meta.spaceId)?.name ??
                    "Inbox";
              return (
                <li
                  key={stash.reflogSelector}
                  className="border-b border-[var(--color-border)] px-2 py-2 last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium text-[var(--color-text)]">
                        {meta.pinned ? (
                          <span className="me-1 text-[var(--color-warning)]" title="Pinned">
                            ★
                          </span>
                        ) : null}
                        <span className="me-1 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                          {stash.reflogSelector}
                        </span>
                        {stash.message}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-[var(--color-text-subtle)]">
                        <span className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1 py-0.5 text-[var(--color-text-muted)]">
                          {spaceName}
                        </span>
                        {stash.branch ? (
                          <span className="truncate">on {stash.branch}</span>
                        ) : null}
                        {dates ? (
                          <span title={dates.detail}>{dates.compact}</span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => onPop(stash.reflogSelector)}
                      title="Apply and remove from stash"
                    >
                      Pop
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => onApply(stash.reflogSelector)}
                      title="Apply but keep in stash"
                    >
                      Apply
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!repositoryId}
                      onClick={() =>
                        mutateMeta(stash, { pinned: !meta.pinned })
                      }
                      title={meta.pinned ? "Unpin" : "Pin to top"}
                    >
                      {meta.pinned ? "Unpin" : "Pin"}
                    </Button>
                    <Dropdown
                      label="Move"
                      ariaLabel={`Move ${stash.reflogSelector}`}
                      align="end"
                      items={[
                        {
                          id: "to-inbox",
                          label: "Inbox",
                          onSelect: () => mutateMeta(stash, { spaceId: null }),
                        },
                        ...store.spaces.map((space) => ({
                          id: `to-${space.id}`,
                          label: space.name,
                          onSelect: () =>
                            mutateMeta(stash, { spaceId: space.id }),
                        })),
                      ]}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      className={cn("text-[var(--color-danger)]")}
                      onClick={() => setDropTarget(stash)}
                    >
                      Drop
                    </Button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      ) : null}

      <Dialog
        open={dropTarget !== null}
        onClose={() => setDropTarget(null)}
        title="Drop stash?"
        description={
          dropTarget
            ? `Remove ${dropTarget.reflogSelector} permanently. This cannot be undone.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDropTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!dropTarget) return;
                onDrop(dropTarget.reflogSelector);
                setDropTarget(null);
                refreshStore();
              }}
            >
              Drop stash
            </Button>
          </>
        }
      />
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
  onRemove,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  onRemove?: () => void;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]",
        active
          ? "border-[color-mix(in_srgb,var(--color-accent)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] text-[var(--color-accent)]"
          : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]",
      )}
    >
      <button type="button" className="font-medium" onClick={onClick}>
        {label}
      </button>
      {onRemove ? (
        <button
          type="button"
          className="text-[var(--color-text-subtle)] hover:text-[var(--color-danger)]"
          aria-label={`Remove ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      ) : null}
    </span>
  );
}
