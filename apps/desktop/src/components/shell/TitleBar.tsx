import { branding } from "@gitmanager/design-tokens";
import { Button, Tooltip } from "@gitmanager/ui";
import { useUiStore } from "@/stores/ui-store";

export function TitleBar() {
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setView = useUiStore((s) => s.setView);

  return (
    <header
      className="flex h-[var(--titlebar-height)] shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-2.5" data-tauri-drag-region>
        <div
          className="flex size-5 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-muted)]"
          aria-hidden
        >
          <span className="font-mono text-[10px] font-semibold text-[var(--color-accent)]">
            Fg
          </span>
        </div>
        <p className="text-sm font-medium tracking-tight" data-tauri-drag-region>
          {branding.displayName}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <Tooltip content="Find repositories">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open search"
            onClick={() => setSearchOpen(true)}
          >
            Find
          </Button>
        </Tooltip>
        <Tooltip content="Command palette">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open command palette"
            onClick={() => setCommandPaletteOpen(true)}
          >
            ⌘K
          </Button>
        </Tooltip>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Open settings"
          onClick={() => setView("settings")}
        >
          Settings
        </Button>
      </div>
    </header>
  );
}
