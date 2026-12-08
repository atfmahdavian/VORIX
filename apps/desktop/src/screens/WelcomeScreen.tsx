import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, LoadingState } from "@gitmanager/ui";
import {
  queryKeys,
  useGitQuery,
  useSettingsQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

export function WelcomeScreen() {
  const gitQuery = useGitQuery();
  const settingsQuery = useSettingsQuery();
  const workspacesQuery = useWorkspacesQuery();
  const setView = useUiStore((s) => s.setView);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const openAddRepository = useUiStore((s) => s.openAddRepository);
  const queryClient = useQueryClient();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  const selectDirectory = async () => {
    setError(null);
    setBusy(true);
    try {
      const path = await nativeApi.selectDirectory();
      if (path) setSelectedPath(path);
    } catch (err) {
      setError(
        err instanceof InvokeError ? err.message : "Unable to open directory picker.",
      );
    } finally {
      setBusy(false);
    }
  };

  const createWorkspace = async () => {
    if (!selectedPath) return;
    setBusy(true);
    setError(null);
    try {
      const name = selectedPath.split(/[/\\]/).filter(Boolean).at(-1) ?? "Workspace";
      const workspace = await nativeApi.createWorkspace({
        name,
        rootPath: selectedPath,
      });
      await nativeApi.updateSettings({
        defaultWorkspaceId: workspace.id,
        onboardingCompleted: true,
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces });
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      setActiveWorkspaceId(workspace.id);
      setView("dashboard");
      openAddRepository("register");
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Failed to create workspace.",
      );
    } finally {
      setBusy(false);
    }
  };

  const continueToDashboard = async () => {
    setBusy(true);
    try {
      await nativeApi.completeOnboarding();
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      if (workspacesQuery.data?.[0]) {
        setActiveWorkspaceId(workspacesQuery.data[0].id);
      }
      setView("dashboard");
    } finally {
      setBusy(false);
    }
  };

  const hasWorkspace = (workspacesQuery.data?.length ?? 0) > 0;

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center gap-6 px-6 py-10">
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">
          {branding.displayName}
        </p>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">{branding.tagline}</p>
      </div>

      <section className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-4">
        <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">Git</h2>
        {gitQuery.isLoading ? (
          <LoadingState label="Detecting Git…" />
        ) : gitQuery.data?.installed ? (
          <p className="forge-mono text-xs text-[var(--color-success)]">
            {gitQuery.data.version} · {gitQuery.data.executablePath}
          </p>
        ) : (
          <p className="text-xs text-[var(--color-danger)]">
            Git not found. Install Git or set a path in Settings.
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-4">
        <h2 className="text-xs font-medium text-[var(--color-text-subtle)]">
          Workspace
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">
          Choose a root folder for this workspace, then add repositories.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={busy} onClick={() => void selectDirectory()}>
            Choose folder
          </Button>
          <Button
            loading={busy}
            disabled={!selectedPath}
            onClick={() => void createWorkspace()}
          >
            Create workspace
          </Button>
        </div>
        {selectedPath ? (
          <p className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {selectedPath}
          </p>
        ) : null}
      </section>

      {error ? (
        <p className="text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {hasWorkspace || settingsQuery.data?.onboardingCompleted ? (
          <Button variant="secondary" loading={busy} onClick={() => void continueToDashboard()}>
            Continue to home
          </Button>
        ) : null}
        <Button variant="ghost" onClick={() => setView("settings")}>
          Settings
        </Button>
      </div>
    </div>
  );
}
