import { useUiStore } from "@/stores/ui-store";

export function TitleBar() {
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  return (
    <header
      className="gm-glass-chrome flex h-9 shrink-0 items-center gap-3 border-b px-3"
      data-tauri-drag-region
    >
      <div className="min-w-0 flex-1" data-tauri-drag-region />
      <button
        type="button"
        aria-label="Open command palette"
        className="gm-glass-chip gm-press flex h-7 w-full max-w-sm items-center justify-between rounded-[var(--radius-md)] px-2.5 text-xs text-[var(--color-text-subtle)] hover:text-[var(--color-text)]"
        onClick={() => setCommandPaletteOpen(true)}
      >
        <span>Search or run a command</span>
        <span className="forge-mono text-[10px]">⌘K</span>
      </button>
      <div className="min-w-0 flex-1" data-tauri-drag-region />
    </header>
  );
}
