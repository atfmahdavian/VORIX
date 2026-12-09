import { useState } from "react";
import type { StatusEntry } from "@gitmanager/shared-types";
import { Button, Dialog } from "@gitmanager/ui";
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
  onResolveOurs?: (paths: string[]) => void;
  onResolveTheirs?: (paths: string[]) => void;
  busy?: boolean;
}

type Bucket = keyof GroupedStatusEntries;

const BUCKET_META: {
  key: Bucket;
  label: string;
  emptyLabel: string;
}[] = [
  { key: "conflicted", label: "Conflicts", emptyLabel: "No merge conflicts" },
  { key: "staged", label: "In this commit", emptyLabel: "Nothing included yet" },
  { key: "unstaged", label: "Changed", emptyLabel: "No other changes" },
  { key: "untracked", label: "New files", emptyLabel: "No new files" },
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
  onResolveOurs,
  onResolveTheirs,
  busy,
}: FileChangeListProps) {
  const [resolvePath, setResolvePath] = useState<string | null>(null);
  const visible = BUCKET_META.filter(({ key }) => grouped[key].length > 0);
  const total =
    grouped.staged.length +
    grouped.unstaged.length +
    grouped.untracked.length +
    grouped.conflicted.length;

  if (total === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-4 text-center">
        <p className="text-sm font-medium text-[var(--color-text)]">All clean</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          No local changes to commit.
        </p>
      </div>
    );
  }

  const conflictCount = grouped.conflicted.length;
  const pendingCount = grouped.unstaged.length + grouped.untracked.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col forge-scroll overflow-auto">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-bg-elevated)]/95 px-2 py-1.5 backdrop-blur-sm">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-subtle)]">
            Changes
          </p>
          <p className="truncate text-[11px] text-[var(--color-text-muted)]">
            {grouped.staged.length > 0
              ? `${grouped.staged.length} in commit`
              : "Nothing selected yet"}
            {pendingCount > 0 ? ` · ${pendingCount} waiting` : ""}
          </p>
        </div>
        {pendingCount > 0 && conflictCount === 0 ? (
          <Button size="sm" disabled={busy} onClick={onStageAll}>
            Include all
          </Button>
        ) : null}
      </div>
      {conflictCount > 0 ? (
        <div className="gm-conflict-banner mx-2 mt-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] px-3 py-2">
          <p className="text-xs font-semibold text-[var(--color-danger)]">
            {conflictCount} merge conflict{conflictCount === 1 ? "" : "s"}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            Fix the files, then Stage resolved on each one.
          </p>
        </div>
      ) : null}
      {visible.map(({ key, label, emptyLabel }) => (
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
          onRequestResolve={setResolvePath}
          onResolveOurs={onResolveOurs}
          onResolveTheirs={onResolveTheirs}
          busy={busy}
        />
      ))}
      <Dialog
        open={resolvePath !== null}
        title="Resolve conflict?"
        description={
          resolvePath
            ? `Choose a side for ${resolvePath}, or stage the file after editing it yourself.`
            : undefined
        }
        onClose={() => setResolvePath(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolvePath(null)}>
              Cancel
            </Button>
            {onResolveOurs ? (
              <Button
                variant="secondary"
                onClick={() => {
                  if (resolvePath) onResolveOurs([resolvePath]);
                  setResolvePath(null);
                }}
              >
                Use ours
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
                Use theirs
              </Button>
            ) : null}
            <Button
              onClick={() => {
                if (resolvePath) onStage([resolvePath]);
                setResolvePath(null);
              }}
            >
              Stage current
            </Button>
          </>
        }
      />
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
  onRequestResolve,
  onResolveOurs,
  onResolveTheirs,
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
  onRequestResolve: (path: string) => void;
  onResolveOurs?: (paths: string[]) => void;
  onResolveTheirs?: (paths: string[]) => void;
  busy?: boolean;
}) {
  return (
    <section className="border-b border-[var(--color-border)] last:border-b-0">
      <div className="flex items-center justify-between gap-2 bg-[var(--color-bg-subtle)] px-2 py-1">
        <span className="text-xs text-[var(--color-text-muted)]">
          {label}
          <span className="ms-1.5 forge-mono text-[11px] text-[var(--color-text-subtle)]">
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
          onResolveOurs={onResolveOurs}
          onResolveTheirs={onResolveTheirs}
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
              onResolve={() => onRequestResolve(entry.path)}
              onResolveOurs={
                onResolveOurs ? () => onResolveOurs([entry.path]) : undefined
              }
              onResolveTheirs={
                onResolveTheirs ? () => onResolveTheirs([entry.path]) : undefined
              }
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
  onResolveOurs,
  onResolveTheirs,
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
  onResolveOurs?: (paths: string[]) => void;
  onResolveTheirs?: (paths: string[]) => void;
  busy?: boolean;
}) {
  if (count === 0) return null;
  const disabled = busy;

  if (bucket === "conflicted") {
    return (
      <div className="flex gap-0.5">
        {onResolveOurs ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onResolveOurs(paths)}
          >
            Ours
          </Button>
        ) : null}
        {onResolveTheirs ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onResolveTheirs(paths)}
          >
            Theirs
          </Button>
        ) : null}
      </div>
    );
  }

  if (bucket === "staged") {
    return (
      <div className="flex gap-0.5">
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onUnstage(paths)}>
          Remove
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={onUnstageAll}>
          Remove all
        </Button>
      </div>
    );
  }
  if (bucket === "unstaged") {
    return (
      <div className="flex gap-0.5">
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onStage(paths)}>
          Include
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
        Include all
      </Button>
    );
  }
  return null;
}

function StatusMark({ xy }: { xy: string }) {
  const code = xy.trim().replace(".", "") || xy.trim() || "M";
  const letter = code.slice(-1);
  const tone =
    letter === "A" || letter === "?"
      ? "text-[var(--color-success)]"
      : letter === "D"
        ? "text-[var(--color-danger)]"
        : letter === "U"
          ? "text-[var(--color-danger)]"
          : "text-[var(--color-warning)]";
  const label =
    letter === "A"
      ? "added"
      : letter === "?"
        ? "untracked"
        : letter === "D"
          ? "deleted"
          : letter === "U"
            ? "conflict"
            : letter === "R"
              ? "renamed"
              : "modified";
  return (
    <span
      className={`w-4 shrink-0 text-center forge-mono text-[10px] font-medium ${tone}`}
      title={label}
      aria-label={label}
    >
      {letter}
    </span>
  );
}

function FileRow({
  entry,
  bucket,
  active,
  onSelect,
  onStage,
  onUnstage,
  onDiscard,
  onResolve,
  onResolveOurs,
  onResolveTheirs,
  busy,
}: {
  entry: StatusEntry;
  bucket: Bucket;
  active: boolean;
  onSelect: () => void;
  onStage: () => void;
  onUnstage: () => void;
  onDiscard: () => void;
  onResolve: () => void;
  onResolveOurs?: () => void;
  onResolveTheirs?: () => void;
  busy?: boolean;
}) {
  return (
    <li className="group flex items-stretch border-t border-[var(--color-border)] first:border-t-0">
      <button
        type="button"
        className={`flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-start text-sm transition-colors ${
          active
            ? "bg-[var(--color-selection)]"
            : "hover:bg-[var(--color-bg-subtle)]"
        }`}
        onClick={onSelect}
      >
        <StatusMark xy={entry.xy} />
        <span className="min-w-0 flex-1 truncate text-[12px] text-[var(--color-text)]">
          {entry.path}
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5 pe-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        {bucket === "staged" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onUnstage}>
            Remove
          </Button>
        ) : null}
        {bucket === "unstaged" || bucket === "untracked" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onStage}>
            Include
          </Button>
        ) : null}
        {bucket === "unstaged" ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onDiscard}>
            Discard
          </Button>
        ) : null}
        {bucket === "conflicted" ? (
          <>
            {onResolveOurs ? (
              <Button size="sm" variant="ghost" disabled={busy} onClick={onResolveOurs}>
                Ours
              </Button>
            ) : null}
            {onResolveTheirs ? (
              <Button size="sm" variant="ghost" disabled={busy} onClick={onResolveTheirs}>
                Theirs
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" disabled={busy} onClick={onResolve}>
              Resolve…
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}