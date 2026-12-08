import { useEffect, useState } from "react";
import { Button, Input, LoadingState, Tabs } from "@gitmanager/ui";
import type { ThemePreference } from "@gitmanager/shared-types";
import { branding } from "@gitmanager/design-tokens";
import {
  queryKeys,
  useDiagnosticsQuery,
  useGitQuery,
  useRepositoryIdentityQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
} from "@/hooks/queries";
import { InvokeError } from "@/lib/invoke";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";
import { useQueryClient } from "@tanstack/react-query";

function flattenDiagnostics(value: unknown, prefix = ""): [string, string][] {
  if (!value || typeof value !== "object") {
    return [[prefix || "value", String(value)]];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      return flattenDiagnostics(entry, path);
    }
    return [[path, entry == null ? "—" : String(entry)]];
  });
}

export function SettingsScreen() {
  const settingsQuery = useSettingsQuery();
  const gitQuery = useGitQuery();
  const diagnosticsQuery = useDiagnosticsQuery(true);
  const updateSettings = useUpdateSettingsMutation();
  const setView = useUiStore((s) => s.setView);
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const identityQuery = useRepositoryIdentityQuery(activeRepositoryId);
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);

  const [theme, setTheme] = useState<ThemePreference>("system");
  const [gitPath, setGitPath] = useState("");
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [identityName, setIdentityName] = useState("");
  const [identityEmail, setIdentityEmail] = useState("");
  const [identityGlobal, setIdentityGlobal] = useState(false);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsQuery.data) return;
    setTheme(settingsQuery.data.theme);
    setGitPath(settingsQuery.data.gitExecutablePath ?? "");
  }, [settingsQuery.data]);

  useEffect(() => {
    if (!identityQuery.data) return;
    setIdentityName(identityQuery.data.name ?? "");
    setIdentityEmail(identityQuery.data.email ?? "");
    setIdentityGlobal(identityQuery.data.scope === "global");
  }, [identityQuery.data]);

  const persistTheme = async (next: ThemePreference) => {
    setTheme(next);
    applyTheme(resolveTheme(next));
    await updateSettings.mutateAsync({
      theme: next,
      gitExecutablePath: settingsQuery.data?.gitExecutablePath ?? null,
    });
  };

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

  const saveIdentity = async () => {
    if (!activeRepositoryId) return;
    setIdentityBusy(true);
    setIdentityError(null);
    try {
      await nativeApi.setRepositoryIdentity(activeRepositoryId, {
        name: identityName.trim() ? identityName.trim() : null,
        email: identityEmail.trim() ? identityEmail.trim() : null,
        global: identityGlobal,
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.repositoryIdentity(activeRepositoryId),
      });
      showFeedback("success", "Git identity saved");
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Failed to save identity.";
      setIdentityError(details);
      showFeedback("error", "Operation failed", details);
    } finally {
      setIdentityBusy(false);
    }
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
            onChange={(id) => void persistTheme(id as ThemePreference)}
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

        <section className="space-y-3">
          <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">
            Git identity
          </h2>
          {!activeRepositoryId ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              Open a repository to view and edit the name and email used for commits in that
              repo.
            </p>
          ) : identityQuery.isLoading ? (
            <LoadingState label="Loading identity…" />
          ) : (
            <>
              <Input
                label="Name"
                value={identityName}
                onChange={(event) => setIdentityName(event.target.value)}
              />
              <Input
                label="Email"
                value={identityEmail}
                onChange={(event) => setIdentityEmail(event.target.value)}
              />
              <label className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
                <input
                  type="checkbox"
                  checked={identityGlobal}
                  onChange={(event) => setIdentityGlobal(event.target.checked)}
                />
                Apply globally (git config --global)
              </label>
              {identityQuery.data ? (
                <p className="text-[11px] text-[var(--color-text-subtle)]">
                  Current scope: {identityQuery.data.scope}
                </p>
              ) : null}
              {identityError ? (
                <p className="text-xs text-[var(--color-danger)]" role="alert">
                  {identityError}
                </p>
              ) : null}
              <Button onClick={() => void saveIdentity()} loading={identityBusy}>
                Save identity
              </Button>
            </>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">About</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {branding.displayName} · {branding.appIdentifier}
          </p>
          {diagnosticsQuery.data ? (
            <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
              {flattenDiagnostics(diagnosticsQuery.data).map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-[var(--color-text-subtle)]">{key}</dt>
                  <dd className="min-w-0 truncate forge-mono text-[var(--color-text-muted)]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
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