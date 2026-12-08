import { useGitQuery, useRepositoryStatusQuery, useSettingsQuery } from "@/hooks/queries";
import { isWorkingTreeClean } from "@/lib/repository-status";
import { resolveTheme } from "@/lib/theme";
import { useUiStore } from "@/stores/ui-store";

export function StatusBar() {
  const gitQuery = useGitQuery();
  const settingsQuery = useSettingsQuery();
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const statusQuery = useRepositoryStatusQuery(activeRepositoryId);
  const theme = settingsQuery.data ? resolveTheme(settingsQuery.data.theme) : "dark";

  const branch =
    statusQuery.data?.branch.head ??
    (statusQuery.data?.branch.detached ? "(detached)" : null);
  const clean = statusQuery.data ? isWorkingTreeClean(statusQuery.data) : null;

  return (
    <footer className="flex h-[var(--statusbar-height)] shrink-0 items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-statusbar)] px-3 forge-mono text-[11px] text-[var(--color-text-subtle)]">
      <div className="flex min-w-0 items-center gap-2.5 truncate">
        <span>
          {gitQuery.isLoading
            ? "Git…"
            : gitQuery.data?.installed
              ? (gitQuery.data.version ?? "Git")
              : "Git missing"}
        </span>
        <span aria-hidden>·</span>
        <span>{theme}</span>
        {activeRepositoryId && branch ? (
          <>
            <span aria-hidden>·</span>
            <span className="truncate">{branch}</span>
            {clean !== null ? (
              <>
                <span aria-hidden>·</span>
                <span
                  className={
                    clean ? "text-[var(--color-success)]" : "text-[var(--color-warning)]"
                  }
                >
                  {clean ? "clean" : "dirty"}
                </span>
              </>
            ) : null}
          </>
        ) : null}
      </div>
      <span className="shrink-0">local SQLite</span>
    </footer>
  );
}