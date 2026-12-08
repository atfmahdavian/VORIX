import { useGitQuery, useSettingsQuery } from "@/hooks/queries";
import { resolveTheme } from "@/lib/theme";

export function StatusBar() {
  const gitQuery = useGitQuery();
  const settingsQuery = useSettingsQuery();
  const theme = settingsQuery.data ? resolveTheme(settingsQuery.data.theme) : "dark";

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
      </div>
      <div className="flex items-center gap-3">
        <span>SQLite local</span>
        <span className="text-[var(--color-border-strong)]">|</span>
        <span>Phase 1</span>
      </div>
    </footer>
  );
}
