import { useEffect, useMemo, useState } from "react";
import { Dialog, Input } from "@gitmanager/ui";
import { useUiStore } from "@/stores/ui-store";

interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setView = useUiStore((s) => s.setView);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const actions = useMemo<PaletteAction[]>(
    () => [
      {
        id: "dashboard",
        label: "Go to Dashboard",
        hint: "Navigation",
        run: () => setView("dashboard"),
      },
      {
        id: "repository",
        label: "Go to Repository",
        hint: "Navigation",
        run: () => setView("repository"),
      },
      {
        id: "settings",
        label: "Open Settings",
        hint: "Navigation",
        run: () => setView("settings"),
      },
      {
        id: "welcome",
        label: "Open Onboarding",
        hint: "Navigation",
        run: () => setView("welcome"),
      },
      {
        id: "search",
        label: "Open Global Search",
        hint: "Foundation",
        run: () => setSearchOpen(true),
      },
    ],
    [setSearchOpen, setView],
  );

  const filtered = actions.filter((action) =>
    action.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <Dialog
      open={open}
      title="Command palette"
      description="Navigate quickly. More commands arrive in later phases."
      onClose={() => {
        setOpen(false);
        setQuery("");
      }}
    >
      <Input
        autoFocus
        placeholder="Type a command…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ul className="mt-3 max-h-64 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)]">
        {filtered.length === 0 ? (
          <li className="px-3 py-3 text-sm text-[var(--color-text-subtle)]">
            No matching commands.
          </li>
        ) : (
          filtered.map((action) => (
            <li
              key={action.id}
              className="border-b border-[var(--color-border)] last:border-b-0"
            >
              <button
                type="button"
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-[var(--color-bg-subtle)]"
                onClick={() => {
                  action.run();
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span>{action.label}</span>
                <span className="text-xs text-[var(--color-text-subtle)]">
                  {action.hint}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
    </Dialog>
  );
}
