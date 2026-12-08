import type { StatusEntry } from "@gitmanager/shared-types";
import { Button } from "@gitmanager/ui";

export interface FileChangeListProps {
  title: string;
  entries: StatusEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  actions?: {
    label: string;
    variant?: "ghost" | "secondary" | "danger";
    onClick: (paths: string[]) => void;
    disabled?: boolean;
  }[];
  emptyLabel?: string;
}

export function FileChangeList({
  title,
  entries,
  selectedPath,
  onSelect,
  actions = [],
  emptyLabel = "No files",
}: FileChangeListProps) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-3 py-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
          {title}
          <span className="ml-2 font-mono text-[11px] font-normal">{entries.length}</span>
        </h3>
        <div className="flex flex-wrap gap-1">
          {actions.map((action) => (
            <Button
              key={action.label}
              size="sm"
              variant={action.variant ?? "ghost"}
              disabled={action.disabled ?? entries.length === 0}
              onClick={() => action.onClick(entries.map((entry) => entry.path))}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
      {entries.length === 0 ? (
        <p className="px-3 py-4 text-sm text-[var(--color-text-subtle)]">{emptyLabel}</p>
      ) : (
        <ul className="max-h-56 overflow-auto">
          {entries.map((entry) => {
            const active = selectedPath === entry.path;
            return (
              <li key={entry.path}>
                <button
                  type="button"
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                      : "hover:bg-[var(--color-bg-subtle)]"
                  }`}
                  onClick={() => onSelect(entry.path)}
                >
                  <span className="font-mono text-[11px] text-[var(--color-text-subtle)]">
                    {entry.xy}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{entry.path}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}