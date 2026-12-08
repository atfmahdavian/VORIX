import { branding } from "@gitmanager/design-tokens";
import { Button, Tooltip } from "@gitmanager/ui";
import { useUiStore } from "@/stores/ui-store";

export function TitleBar() {
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setNotificationsOpen = useUiStore((s) => s.setNotificationsOpen);

  return (
    <header
      className="flex h-[var(--titlebar-height)] shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-3" data-tauri-drag-region>
        <div
          className="flex size-6 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)]"
          aria-hidden
        >
          <span className="font-mono text-[10px] font-semibold text-[var(--color-accent)]">
            Fg
          </span>
        </div>
        <div className="leading-tight" data-tauri-drag-region>
          <p className="text-sm font-semibold tracking-tight">{branding.displayName}</p>
          <p className="text-[11px] text-[var(--color-text-subtle)]">Git workspace</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Tooltip content="Search (foundation)">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open search"
            onClick={() => setSearchOpen(true)}
          >
            Search
          </Button>
        </Tooltip>
        <Tooltip content="Command palette">
          <Button
            variant="secondary"
            size="sm"
            aria-label="Open command palette"
            onClick={() => setCommandPaletteOpen(true)}
          >
            ⌘K
          </Button>
        </Tooltip>
        <Tooltip content="Notifications">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Open notifications"
            onClick={() => setNotificationsOpen(true)}
          >
            Alerts
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}
