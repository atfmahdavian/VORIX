import { useGitQuery, useRepositoryStatusQuery, useSettingsQuery } from "@/hooks/queries";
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

  return (
    <footer className="flex h-[var(--statusbar-height)] shrink-0 items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-statusbar)] px-3 font-mono text-[11px] text-[var(--color-text-subtle)]">
      <div className="flex items-center gap-3">
        <span>
          Git:{" "}
          {gitQuery.isLoading
            ? "checking…"
            : gitQuery.data?.installed
              ? (gitQuery.data.version ?? "installed")
              : "not installed"}
        </span>
        <span className="text-[var(--color-border-strong)]">|</span>
        <span>Theme: {theme}</span>
        {activeRepositoryId ? (
          <>
            <span className="text-[var(--color-border-strong)]">|</span>
            <span>Branch: {branch ?? "…"}</span>
          </>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <span>SQLite local</span>
        <span className="text-[var(--color-border-strong)]">|</span>
        <span>Phase 2</span>
      </div>
    </footer>
  );
}