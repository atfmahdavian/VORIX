import { useUiStore } from "@/stores/ui-store";

export function TitleBar() {
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setView = useUiStore((s) => s.setView);

  return (
    <header
      className="flex h-9 shrink-0 items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg)] px-3"
      data-tauri-drag-region
    >
      <div className="min-w-0 flex-1" data-tauri-drag-region />
      <button
        type="button"
        aria-label="Open command palette"
        className="flex h-7 w-full max-w-sm items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-2.5 text-xs text-[var(--color-text-subtle)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]"
        onClick={() => setCommandPaletteOpen(true)}
      >
        <span>Search or run a command</span>
        <span className="forge-mono text-[10px]">⌘K</span>
      </button>
      <div className="flex min-w-0 flex-1 justify-end" data-tauri-drag-region>
        <button
          type="button"
          aria-label="Open settings"
          className="rounded-[var(--radius-sm)] px-2 py-1 text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)]"
          onClick={() => setView("settings")}
        >
          Settings
        </button>
      </div>
    </header>
  );
}
