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
    <div className="flex h-full items-center justify-center overflow-auto px-8 py-10">
      <div className="w-full max-w-md">
        <p className="text-lg font-semibold tracking-tight text-[var(--color-text)]">
          {branding.displayName}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">
          {branding.tagline}
        </p>

        <div className="mt-8">
          {gitQuery.isLoading ? (
            <LoadingState label="Detecting Git…" />
          ) : gitQuery.data?.installed ? (
            <p className="forge-mono text-xs text-[var(--color-text-subtle)]">
              {gitQuery.data.version}
            </p>
          ) : (
            <p className="text-xs text-[var(--color-danger)]">
              Git not found. Install Git or set a path in Settings.
            </p>
          )}
        </div>

        <p className="mt-6 text-sm leading-relaxed text-[var(--color-text-muted)]">
          Choose a folder for this workspace, then add the repositories you work in.
        </p>
        {selectedPath ? (
          <p className="mt-3 truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {selectedPath}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button loading={busy} onClick={() => void selectDirectory()}>
            Choose folder
          </Button>
          <Button
            variant="secondary"
            loading={busy}
            disabled={!selectedPath}
            onClick={() => void createWorkspace()}
          >
            Create workspace
          </Button>
          {hasWorkspace || settingsQuery.data?.onboardingCompleted ? (
            <Button variant="ghost" loading={busy} onClick={() => void continueToDashboard()}>
              Continue
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
