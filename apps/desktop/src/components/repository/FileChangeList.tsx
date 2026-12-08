import type { StatusEntry } from "@gitmanager/shared-types";
import { Button } from "@gitmanager/ui";
import type { GroupedStatusEntries } from "@/lib/repository-status";

export interface FileChangeListProps {
  grouped: GroupedStatusEntries;
  selectedPath: string | null;
  onSelect: (path: string, bucket: "staged" | "unstaged" | "untracked" | "conflicted") => void;
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onDiscardPaths: (paths: string[]) => void;
  onRequestDiscardAll: () => void;
  busy?: boolean;
}

type Bucket = keyof GroupedStatusEntries;

const BUCKET_META: {
  key: Bucket;
  label: string;
  emptyLabel: string;
}[] = [
  { key: "staged", label: "Staged", emptyLabel: "Nothing staged" },
  { key: "unstaged", label: "Unstaged", emptyLabel: "No unstaged changes" },
  { key: "untracked", label: "Untracked", emptyLabel: "No untracked files" },
  { key: "conflicted", label: "Conflicted", emptyLabel: "No merge conflicts" },
];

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
  busy,
}: FileChangeListProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col forge-scroll overflow-auto">
      {BUCKET_META.map(({ key, label, emptyLabel }) => (
        <ChangeSection
          key={key}
          bucket={key}
          label={label}
          emptyLabel={emptyLabel}
          entries={grouped[key]}
          selectedPath={selectedPath}
          onSelect={onSelect}
          onStage={onStage}
          onStageAll={onStageAll}
          onUnstage={onUnstage}
          onUnstageAll={onUnstageAll}
          onDiscardPaths={onDiscardPaths}
          onRequestDiscardAll={onRequestDiscardAll}
          busy={busy}
        />
      ))}
    </div>
  );
}

function ChangeSection({
  bucket,
  label,
  emptyLabel,
  entries,
  selectedPath,
  onSelect,
  onStage,
  onStageAll,
  onUnstage,
  onUnstageAll,
  onDiscardPaths,
  onRequestDiscardAll,
  busy,
}: {
  bucket: Bucket;
  label: string;
  emptyLabel: string;
  entries: StatusEntry[];
  selectedPath: string | null;
  onSelect: FileChangeListProps["onSelect"];
  onStage: FileChangeListProps["onStage"];
  onStageAll: FileChangeListProps["onStageAll"];
  onUnstage: FileChangeListProps["onUnstage"];
  onUnstageAll: FileChangeListProps["onUnstageAll"];
  onDiscardPaths: FileChangeListProps["onDiscardPaths"];
  onRequestDiscardAll: FileChangeListProps["onRequestDiscardAll"];
  busy?: boolean;
}) {
  return (
    <section className="border-b border-[var(--color-border)] last:border-b-0">
      <div className="flex items-center justify-between gap-2 bg-[var(--color-bg-subtle)] px-2 py-1">
        <span className="text-xs text-[var(--color-text-muted)]">
          {label}
          <span className="ml-1.5 forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {entries.length}
          </span>
        </span>
        <SectionBulkActions
          bucket={bucket}
          count={entries.length}
          onStage={onStage}
          onStageAll={onStageAll}
          onUnstage={onUnstage}
          onUnstageAll={onUnstageAll}
          onRequestDiscardAll={onRequestDiscardAll}
          paths={entries.map((e) => e.path)}
          busy={busy}
        />
      </div>
      {entries.length === 0 ? (
        <p className="px-2 py-2 text-xs text-[var(--color-text-subtle)]">{emptyLabel}</p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <FileRow
              key={`${bucket}:${entry.path}`}
              entry={entry}
              bucket={bucket}
              active={selectedPath === entry.path}
              onSelect={() => onSelect(entry.path, bucket)}
              onStage={() => onStage([entry.path])}
              onUnstage={() => onUnstage([entry.path])}
              onDiscard={() => onDiscardPaths([entry.path])}
              busy={busy}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SectionBulkActions({
  bucket,
  count,
  paths,
  onStage,
  onStageAll,
  onUnstage,
  onUnstageAll,
  onRequestDiscardAll,
  busy,
}: {
  bucket: Bucket;
  count: number;
  paths: string[];
  onStage: (paths: string[]) => void;
  onStageAll: () => void;
  onUnstage: (paths: string[]) => void;
  onUnstageAll: () => void;
  onRequestDiscardAll: () => void;
  busy?: boolean;
}) {
  if (count === 0) return null;
  const disabled = busy;

  if (bucket === "staged") {
    return (
      <div className="flex gap-0.5">
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onUnstage(paths)}>
          Unstage
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onUnstageAll}>
          All
        </Button>
      </div>
    );
  }
  if (bucket === "unstaged") {
    return (
      <div className="flex gap-0.5">
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onStage(paths)}>
          Stage
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onStageAll}>
          All
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onRequestDiscardAll}>
          Discard all
        </Button>
      </div>
    );
  }
  if (bucket === "untracked") {
    return (
      <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onStage(paths)}>
        Stage all
      </Button>
    );
  }
  return null;
}

function FileRow({
  entry,
  bucket,
  active,
  onSelect,
  onStage,
  onUnstage,
  onDiscard,
  busy,
}: {
  entry: StatusEntry;
  bucket: Bucket;
  active: boolean;
  onSelect: () => void;
  onStage: () => void;
  onUnstage: () => void;
  onDiscard: () => void;
  busy?: boolean;
}) {
  return (
    <li className="group flex items-stretch border-t border-[var(--color-border)] first:border-t-0">
      <button
        type="button"
        className={`flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm transition-colors ${
          active
            ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
            : "hover:bg-[var(--color-bg-subtle)]"
        }`}
        onClick={onSelect}
      >
        <span className="forge-mono text-[10px] text-[var(--color-text-subtle)]">{entry.xy}</span>
        <span className="min-w-0 flex-1 truncate forge-mono text-[11px]">{entry.path}</span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5 pr-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        {bucket === "staged" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onUnstage}>
            Unstage
          </Button>
        ) : null}
        {bucket === "unstaged" || bucket === "untracked" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onStage}>
            Stage
          </Button>
        ) : null}
        {bucket === "unstaged" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onDiscard}>
            Discard
          </Button>
        ) : null}
      </div>
    </li>
  );
}