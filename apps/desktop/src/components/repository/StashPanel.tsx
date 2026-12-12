import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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

/**
 * Stashes with named shelves ("spaces"). The panel keeps one primary action
 * (save a stash), a short row of space tabs, and three actions per stash:
 * Pop, Apply, and a menu for the rest.
 */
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
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(true);
  const [filter, setFilter] = useState<string>(ALL_FILTER);
  const [store, setStore] = useState<StashSpaceStore>(() =>
    readStashSpaceStore(repositoryId ?? ""),
  );

  const [saveOpen, setSaveOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [targetSpaceId, setTargetSpaceId] = useState<string | null>(null);
  const [pinNew, setPinNew] = useState(false);

  const [spacesOpen, setSpacesOpen] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [dropTarget, setDropTarget] = useState<StashEntry | null>(null);

  useEffect(() => {
    setStore(readStashSpaceStore(repositoryId ?? ""));
    setFilter(ALL_FILTER);
    setTargetSpaceId(null);
  }, [repositoryId]);

  useEffect(() => {
    setStore(readStashSpaceStore(repositoryId ?? ""));
  }, [repositoryId, stashes]);

  const refreshStore = () => setStore(readStashSpaceStore(repositoryId ?? ""));

  const enriched = useMemo(
    () =>
      stashes.map((stash) => {
        const key = stashMetaKey(stash);
        return { stash, key, meta: getStashMeta(store, key) };
      }),
    [stashes, store],
  );

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    map.set(INBOX_SPACE_ID, 0);
    for (const space of store.spaces) map.set(space.id, 0);
    let pinned = 0;
    for (const row of enriched) {
      if (row.meta.pinned) pinned += 1;
      const id = row.meta.spaceId ?? INBOX_SPACE_ID;
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return { map, pinned };
  }, [enriched, store.spaces]);

  const visible = useMemo(() => {
    let rows = enriched;
    if (filter === PINNED_FILTER) rows = rows.filter((row) => row.meta.pinned);
    else if (filter === INBOX_SPACE_ID) rows = rows.filter((row) => !row.meta.spaceId);
    else if (filter !== ALL_FILTER) rows = rows.filter((row) => row.meta.spaceId === filter);
    return [...rows].sort((a, b) => {
      if (a.meta.pinned !== b.meta.pinned) return a.meta.pinned ? -1 : 1;
      return a.stash.index - b.stash.index;
    });
  }, [enriched, filter]);

  const spacesWithStashes = store.spaces.filter(
    (space) => (counts.map.get(space.id) ?? 0) > 0,
  );
  const spaceName = (spaceId: string | null) =>
    spaceId == null
      ? t("stash.inbox")
      : store.spaces.find((space) => space.id === spaceId)?.name ?? t("stash.inbox");

  const mutateMeta = (stash: StashEntry, patch: Parameters<typeof upsertStashMeta>[2]) => {
    if (!repositoryId) return;
    setStore(upsertStashMeta(repositoryId, stashMetaKey(stash), patch));
  };

  const saveStash = () => {
    onStash(message.trim(), { spaceId: targetSpaceId, pin: pinNew });
    setMessage("");
    setPinNew(false);
    setSaveOpen(false);
    setExpanded(true);
    setFilter(targetSpaceId ?? INBOX_SPACE_ID);
  };

  return (
    <div className="flex min-h-0 flex-col border-t border-[var(--color-border)]">
      <div className="flex shrink-0 items-center justify-between gap-2 px-2 py-1.5">
        <button
          type="button"
          className="min-w-0 flex-1 text-start"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <p className="text-micro font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
            {t("stash.title")}
            {stashes.length > 0 ? ` · ${stashes.length}` : ""}
          </p>
          <p className="truncate text-micro text-[var(--color-text-subtle)]">
            {loading
              ? t("common.loading")
              : stashes.length === 0
                ? t("stash.emptyHint")
                : t("stash.spacesInUse", {
                    count: spacesWithStashes.length + 1,
                    action: expanded ? t("stash.hide") : t("stash.show"),
                  })}
          </p>
        </button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !canStash}
          title={canStash ? t("stash.saveTitle") : t("stash.nothingToStash")}
          onClick={() => {
            setTargetSpaceId(filter !== ALL_FILTER && filter !== PINNED_FILTER ? filter : null);
            setSaveOpen(true);
          }}
        >
          {t("stash.stashChanges")}
        </Button>
      </div>

      {expanded ? (
        <div className="space-y-2 px-2 pb-2">
          <div className="flex flex-wrap items-center gap-1">
            <Chip
              active={filter === ALL_FILTER}
              label={t("stash.allFilter", { count: stashes.length })}
              onClick={() => setFilter(ALL_FILTER)}
            />
            <Chip
              active={filter === INBOX_SPACE_ID}
              label={`${t("stash.inbox")} ${counts.map.get(INBOX_SPACE_ID) ?? 0}`}
              onClick={() => setFilter(INBOX_SPACE_ID)}
            />
            {counts.pinned > 0 ? (
              <Chip
                active={filter === PINNED_FILTER}
                label={`★ ${counts.pinned}`}
                title={t("stash.pinnedTitle")}
                onClick={() => setFilter(PINNED_FILTER)}
              />
            ) : null}
            {spacesWithStashes.map((space) => (
              <Chip
                key={space.id}
                active={filter === space.id}
                label={`${space.name} ${counts.map.get(space.id) ?? 0}`}
                onClick={() => setFilter(space.id)}
              />
            ))}
            <button
              type="button"
              className="rounded-full border border-dashed border-[var(--color-border)] px-2 py-0.5 text-micro text-[var(--color-text-subtle)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              onClick={() => setSpacesOpen(true)}
            >
              {t("stash.spaces")}
            </button>
          </div>
          <p className="text-micro leading-relaxed text-[var(--color-text-subtle)]">
            {t("stash.popApplyHint")}
          </p>
        </div>
      ) : null}

      {expanded && stashes.length > 0 ? (
        <ul className="forge-scroll max-h-60 min-h-0 overflow-auto border-t border-[var(--color-border)]">
          {visible.length === 0 ? (
            <li className="px-2.5 py-3 text-micro text-[var(--color-text-subtle)]">
              {t("stash.emptySpace")}
            </li>
          ) : (
            visible.map(({ stash, meta }) => {
              const dates = stash.createdAt ? formatDualCalendarDate(stash.createdAt) : null;
              return (
                <li
                  key={stash.reflogSelector}
                  className="border-b border-[var(--color-border)] px-2 py-2 last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-caption font-medium text-[var(--color-text)]">
                        {meta.pinned ? (
                          <span
                            className="me-1 text-[var(--color-warning)]"
                            title={t("stash.pinned")}
                          >
                            ★
                          </span>
                        ) : null}
                        {stash.message}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-micro text-[var(--color-text-subtle)]">
                        <span className="forge-mono">{stash.reflogSelector}</span>
                        <span className="rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-1 py-0.5 text-[var(--color-text-muted)]">
                          {spaceName(meta.spaceId)}
                        </span>
                        {stash.branch ? <span className="truncate">{stash.branch}</span> : null}
                        {dates ? <span title={dates.detail}>{dates.compact}</span> : null}
                      </p>
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => onPop(stash.reflogSelector)}
                      title={t("stash.popTitle")}
                    >
                      {t("stash.pop")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => onApply(stash.reflogSelector)}
                      title={t("stash.applyTitle")}
                    >
                      {t("stash.apply")}
                    </Button>
                    <Dropdown
                      label={t("stash.more")}
                      ariaLabel={t("stash.moreAria", { ref: stash.reflogSelector })}
                      align="end"
                      items={[
                        {
                          id: "pin",
                          label: meta.pinned ? t("stash.unpin") : t("stash.pin"),
                          onSelect: () => mutateMeta(stash, { pinned: !meta.pinned }),
                        },
                        {
                          id: "to-inbox",
                          label: t("stash.moveToInbox"),
                          onSelect: () => mutateMeta(stash, { spaceId: null }),
                        },
                        ...store.spaces.map((space) => ({
                          id: `to-${space.id}`,
                          label: t("stash.moveTo", { name: space.name }),
                          onSelect: () => mutateMeta(stash, { spaceId: space.id }),
                        })),
                        {
                          id: "drop",
                          label: t("stash.dropStash"),
                          hint: t("stash.dropHint"),
                          onSelect: () => setDropTarget(stash),
                        },
                      ]}
                    />
                  </div>
                </li>
              );
            })
          )}
        </ul>
      ) : null}

      <Dialog
        open={saveOpen}
        title={t("stash.saveDialogTitle")}
        description={t("stash.saveDialogDesc")}
        className="max-w-md"
        onClose={() => setSaveOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSaveOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button disabled={!canStash || busy} onClick={saveStash}>
              {t("stash.stashBtn")}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            autoFocus
            label={t("stash.messageLabel")}
            placeholder={t("stash.messagePlaceholder")}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveStash();
            }}
          />
          <label className="block text-micro font-medium text-[var(--color-text-muted)]">
            {t("stash.spaceLabel")}
            <select
              className="gm-field mt-1 w-full text-caption"
              value={targetSpaceId ?? INBOX_SPACE_ID}
              onChange={(event) =>
                setTargetSpaceId(
                  event.target.value === INBOX_SPACE_ID ? null : event.target.value,
                )
              }
            >
              <option value={INBOX_SPACE_ID}>{t("stash.inbox")}</option>
              {store.spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-caption text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={pinNew}
              onChange={(event) => setPinNew(event.target.checked)}
            />
            {t("stash.pinOnTop")}
          </label>
          {currentBranch ? (
            <p className="text-micro text-[var(--color-text-subtle)]">
              {t("stash.branch")}{" "}
              <span className="font-medium text-[var(--color-text-muted)]">{currentBranch}</span>
            </p>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={spacesOpen}
        title={t("stash.spacesTitle")}
        description={t("stash.spacesDesc")}
        className="max-w-md"
        onClose={() => setSpacesOpen(false)}
        footer={
          <Button variant="secondary" onClick={() => setSpacesOpen(false)}>
            {t("common.done")}
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            <Input
              className="min-w-0 flex-1"
              placeholder={t("stash.newSpacePlaceholder")}
              value={newSpaceName}
              onChange={(event) => setNewSpaceName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || !repositoryId || !newSpaceName.trim()) return;
                event.preventDefault();
                setStore(addStashSpace(repositoryId, newSpaceName));
                setNewSpaceName("");
              }}
            />
            <Button
              size="sm"
              disabled={!repositoryId || !newSpaceName.trim()}
              onClick={() => {
                if (!repositoryId || !newSpaceName.trim()) return;
                setStore(addStashSpace(repositoryId, newSpaceName));
                setNewSpaceName("");
              }}
            >
              {t("stash.add")}
            </Button>
          </div>
          <ul className="space-y-1">
            <li className="gm-glass-chip flex items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-caption text-[var(--color-text-muted)]">
              <span>{t("stash.inbox")}</span>
              <span className="forge-mono text-micro">{counts.map.get(INBOX_SPACE_ID) ?? 0}</span>
            </li>
            {store.spaces.map((space) => (
              <li
                key={space.id}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--color-bg)] px-2 py-1.5 text-caption text-[var(--color-text-muted)]"
              >
                <span className="min-w-0 truncate">
                  {space.name}
                  <span className="ms-1.5 forge-mono text-micro text-[var(--color-text-subtle)]">
                    {counts.map.get(space.id) ?? 0}
                  </span>
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-micro text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-danger)]"
                  onClick={() => {
                    if (!repositoryId) return;
                    setStore(removeStashSpace(repositoryId, space.id));
                    if (filter === space.id) setFilter(ALL_FILTER);
                    if (targetSpaceId === space.id) setTargetSpaceId(null);
                  }}
                >
                  {t("stash.removeSpace")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>

      <Dialog
        open={dropTarget !== null}
        onClose={() => setDropTarget(null)}
        title={t("stash.dropDialogTitle")}
        description={
          dropTarget
            ? t("stash.dropDesc", { ref: dropTarget.reflogSelector })
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDropTarget(null)}>
              {t("common.cancel")}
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
              {t("stash.dropConfirm")}
            </Button>
          </>
        }
      />
    </div>
  );
}

function Chip({
  active,
  label,
  title,
  onClick,
}: {
  active: boolean;
  label: string;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      className={cn(
        "rounded-full border px-2 py-0.5 text-micro font-medium transition-colors",
        active
          ? "border-[color-mix(in_srgb,var(--color-accent)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] text-[var(--color-accent)]"
          : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]",
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
