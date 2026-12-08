import { useEffect, useState } from "react";
import { Button, Input, LoadingState, Tabs } from "@gitmanager/ui";
import type { ThemePreference } from "@gitmanager/shared-types";
import {
  useDiagnosticsQuery,
  useGitQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
} from "@/hooks/queries";

export function SettingsScreen() {
  const settingsQuery = useSettingsQuery();
  const gitQuery = useGitQuery();
  const diagnosticsQuery = useDiagnosticsQuery(true);
  const updateSettings = useUpdateSettingsMutation();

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
    setSavedMessage("Preferences saved.");
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-8 py-8">
      <header className="animate-in-slide">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-subtle)]">
          Settings
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Preferences & diagnostics
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          Theme, Git executable configuration, and local environment details. Credentials
          are never stored in plain text.
        </p>
      </header>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5 animate-in-fade">
        <h2 className="text-sm font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Choose light, dark, or follow the operating system.
        </p>
        <div className="mt-4">
          <Tabs
            value={theme}
            onChange={(id) => setTheme(id as ThemePreference)}
            items={[
              { id: "system", label: "System" },
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
          />
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
        <h2 className="text-sm font-semibold">Git executable</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Leave empty to resolve `git` from PATH. Provide an absolute path to override.
        </p>
        <div className="mt-4 space-y-3">
          <Input
            label="Executable path"
            placeholder="/usr/bin/git"
            value={gitPath}
            onChange={(event) => setGitPath(event.target.value)}
          />
          {gitQuery.isFetching ? (
            <LoadingState label="Re-detecting Git…" />
          ) : gitQuery.data?.installed ? (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-success-muted)] px-3 py-2 text-sm text-[var(--color-success)]">
              Detected: {gitQuery.data.version} at{" "}
              <span className="font-mono text-xs">{gitQuery.data.executablePath}</span>
            </div>
          ) : (
            <div className="rounded-[var(--radius-md)] bg-[var(--color-danger-muted)] px-3 py-2 text-sm text-[var(--color-danger)]">
              Git not found. Install Git or set a valid executable path.
              {gitQuery.data?.error ? (
                <span className="mt-1 block font-mono text-xs opacity-80">
                  {gitQuery.data.error}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
        <h2 className="text-sm font-semibold">Diagnostics</h2>
        {diagnosticsQuery.isLoading ? (
          <LoadingState className="mt-3" />
        ) : diagnosticsQuery.data ? (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--color-text-subtle)]">App version</dt>
              <dd className="font-mono text-xs">{diagnosticsQuery.data.appVersion}</dd>
            </div>
            <div>
              <dt className="text-[var(--color-text-subtle)]">Platform</dt>
              <dd className="font-mono text-xs">
                {diagnosticsQuery.data.platform}/{diagnosticsQuery.data.arch}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--color-text-subtle)]">Database path</dt>
              <dd className="break-all font-mono text-xs">
                {diagnosticsQuery.data.databasePath}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-[var(--color-text-muted)]">
            Diagnostics unavailable.
          </p>
        )}
      </section>

      <div className="flex items-center gap-3">
        <Button onClick={() => void save()} loading={updateSettings.isPending}>
          Save preferences
        </Button>
        {savedMessage ? (
          <span className="text-sm text-[var(--color-success)]">{savedMessage}</span>
        ) : null}
      </div>
    </div>
  );
}
