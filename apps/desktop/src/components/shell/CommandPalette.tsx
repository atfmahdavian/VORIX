import { useEffect, useMemo, useState } from "react";
import { Dialog, Input } from "@gitmanager/ui";
import { useUpdateSettingsMutation } from "@/hooks/queries";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { useUiStore } from "@/stores/ui-store";
import { useUpdateStore } from "@/stores/update-store";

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
  const openAddRepository = useUiStore((s) => s.openAddRepository);
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const setRepositoryMode = useUiStore((s) => s.setRepositoryMode);
  const setProfileEditorOpen = useUiStore((s) => s.setProfileEditorOpen);
  const setCreateWorkspaceOpen = useUiStore((s) => s.setCreateWorkspaceOpen);
  const updateSettings = useUpdateSettingsMutation();
  const checkForUpdates = useUpdateStore((s) => s.check);
  const installOrDownload = useUpdateStore((s) => s.installOrDownload);
  const updatePhase = useUpdateStore((s) => s.phase);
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
        id: "home",
        label: "Go to Home",
        hint: "Navigation",
        run: () => setView("dashboard"),
      },
      ...(activeRepositoryId
        ? [
            {
              id: "working-copy",
              label: "Open Working Copy",
              hint: "Navigation",
              run: () => setView("repository"),
            },
          ]
        : []),
      {
        id: "settings",
        label: "Open Settings",
        hint: "Navigation",
        run: () => setView("settings"),
      },
      {
        id: "design-system",
        label: "Open design system",
        hint: "Internal",
        run: () => setView("design"),
      },
      {
        id: "profile",
        label: "Edit profile and photo",
        hint: "Account",
        run: () => setProfileEditorOpen(true),
      },
      {
        id: "new-workspace",
        label: "New workspace",
        hint: "Workspaces",
        run: () => setCreateWorkspaceOpen(true),
      },
      ...([
        ["system", "Theme: Auto"],
        ["light", "Theme: Light"],
        ["dark", "Theme: Dark"],
      ] as const).map(([value, label]) => ({
        id: `theme-${value}`,
        label,
        hint: "Appearance",
        run: () => {
          applyTheme(resolveTheme(value));
          void updateSettings.mutateAsync({ theme: value });
        },
      })),
      {
        id: "check-updates",
        label: "Check for updates",
        hint: "GitHub Releases",
        run: () => {
          setView("settings");
          void checkForUpdates({ force: true });
        },
      },
      ...(updatePhase === "available"
        ? [
            {
              id: "install-update",
              label: "Install / download update",
              hint: "GitHub Releases",
              run: () => {
                void installOrDownload();
              },
            },
          ]
        : []),
      {
        id: "add",
        label: "Add Repository",
        hint: "Repositories",
        run: () => openAddRepository("register"),
      },
      {
        id: "find",
        label: "Find Repositories",
        hint: "Search",
        run: () => setSearchOpen(true),
      },
      ...(activeRepositoryId
        ? [
            {
              id: "mode-changes",
              label: "Mode: Changes",
              hint: "Working copy",
              run: () => {
                setRepositoryMode("changes");
                setView("repository");
              },
            },
            {
              id: "mode-history",
              label: "Mode: History",
              hint: "Working copy",
              run: () => {
                setRepositoryMode("history");
                setView("repository");
              },
            },
            {
              id: "mode-branches",
              label: "Mode: Branches",
              hint: "Working copy",
              run: () => {
                setRepositoryMode("branches");
                setView("repository");
              },
            },
            {
              id: "mode-remotes",
              label: "Mode: Remotes",
              hint: "Working copy",
              run: () => {
                setRepositoryMode("remotes");
                setView("repository");
              },
            },
          ]
        : []),
    ],
    [
      activeRepositoryId,
      checkForUpdates,
      installOrDownload,
      openAddRepository,
      setRepositoryMode,
      setSearchOpen,
      setView,
      updatePhase,
    ],
  );

  const filtered = actions.filter((action) =>
    action.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <Dialog
      open={open}
      title="Command palette"
      description="Jump to screens and repository modes."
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
      <ul className="mt-3 max-h-64 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] forge-scroll">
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
                className="flex w-full items-center justify-between px-3 py-2 text-start text-sm hover:bg-[var(--color-bg-subtle)]"
                onClick={() => {
                  action.run();
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span>{action.label}</span>
                <span className="text-micro text-[var(--color-text-subtle)]">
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