import { useEffect, useState } from "react";
import { Button, Input, LoadingState, Tabs } from "@gitmanager/ui";
import type { ThemePreference } from "@gitmanager/shared-types";
import { branding } from "@gitmanager/design-tokens";
import {
  useDiagnosticsQuery,
  useGitQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
} from "@/hooks/queries";
import { useUiStore } from "@/stores/ui-store";

export function SettingsScreen() {
  const settingsQuery = useSettingsQuery();
  const gitQuery = useGitQuery();
  const diagnosticsQuery = useDiagnosticsQuery(true);
  const updateSettings = useUpdateSettingsMutation();
  const setView = useUiStore((s) => s.setView);

  const [theme, setTheme] = useState<ThemePreference>("system");
  const [gitPath, setGitPath] = useState("");
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsQuery.data) return;
    setTheme(settingsQuery.data.theme);
    setGitPath(settingsQuery.data.gitExecutablePath ?? "");
  }, [settingsQuery.data]);

  if (settingsQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingState label="Loading settings…" />
      </div>
    );
  }

  const save = async () => {
    await updateSettings.mutateAsync({
      theme,
      gitExecutablePath: gitPath.trim() ? gitPath.trim() : null,
    });
    await gitQuery.refetch();
    await diagnosticsQuery.refetch();
    setSavedMessage("Saved.");
  };

  return (
    <div className="flex h-full flex-col overflow-auto forge-scroll">
      <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Settings</h1>
          <p className="text-xs text-[var(--color-text-muted)]">
            Appearance, Git executable, and local diagnostics.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setView("dashboard")}>
          Home
        </Button>
      </header>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-4">
        <section className="space-y-3">
          <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">Appearance</h2>
          <Tabs
            value={theme}
            onChange={(id) => setTheme(id as ThemePreference)}
            items={[
              { id: "system", label: "System" },
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
          />
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">
            Git executable
          </h2>
          <Input
            label="Path override"
            placeholder="Leave empty to use PATH"
            value={gitPath}
            onChange={(event) => setGitPath(event.target.value)}
            hint="Credentials stay in the OS Git credential helper / SSH agent."
          />
          {gitQuery.data?.installed ? (
            <p className="forge-mono text-[11px] text-[var(--color-success)]">
              {gitQuery.data.version} · {gitQuery.data.executablePath}
            </p>
          ) : (
            <p className="text-xs text-[var(--color-danger)]">Git not detected.</p>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">About</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {branding.displayName} · {branding.appIdentifier}
          </p>
          {diagnosticsQuery.data ? (
            <pre className="overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3 forge-mono text-[11px] text-[var(--color-text-muted)]">
              {JSON.stringify(diagnosticsQuery.data, null, 2)}
            </pre>
          ) : null}
        </section>

        <div className="flex items-center gap-2">
          <Button onClick={() => void save()} loading={updateSettings.isPending}>
            Save
          </Button>
          {savedMessage ? (
            <span className="text-xs text-[var(--color-success)]">{savedMessage}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
