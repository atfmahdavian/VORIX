import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, EmptyState, LoadingState } from "@gitmanager/ui";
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

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8 px-8 py-12">
      <div className="animate-in-slide">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-accent)]">
          {branding.displayName}
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[var(--color-text)]">
          A Git workspace built for scale
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--color-text-muted)]">
          {branding.description} This first phase establishes the desktop shell, local
          persistence, and safe Git detection — without fake data.
        </p>
      </div>

      <section className="grid gap-4 animate-in-fade md:grid-cols-2">
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            Git detection
          </h2>
          {gitQuery.isLoading ? (
            <LoadingState className="mt-4" label="Detecting Git…" />
          ) : gitQuery.data?.installed ? (
            <div className="mt-3 space-y-1 text-sm text-[var(--color-text-muted)]">
              <p className="text-[var(--color-success)]">Git is installed.</p>
              <p className="font-mono text-xs">{gitQuery.data.version}</p>
              <p className="font-mono text-xs break-all">
                {gitQuery.data.executablePath}
              </p>
            </div>
          ) : (
            <EmptyState
              className="mt-3"
              title="Git not installed"
              description="Install Git and ensure it is on your PATH, or set a custom executable path in Settings."
            />
          )}
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            Add a workspace directory
          </h2>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Choose a local folder that will own repository groups. You can add or clone
            repositories into it afterward.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={selectDirectory} loading={busy} variant="secondary">
              Select directory
            </Button>
            <Button
              onClick={createWorkspace}
              disabled={!selectedPath || busy}
              loading={busy && Boolean(selectedPath)}
            >
              Create workspace
            </Button>
          </div>
          {selectedPath ? (
            <p className="mt-3 break-all font-mono text-xs text-[var(--color-text-subtle)]">
              {selectedPath}
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg-subtle)]/50 p-5">
        <h2 className="text-sm font-semibold">How repositories get in</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--color-text-muted)]">
          <li>Select an existing local Git repository from the dashboard.</li>
          <li>Clone from a remote (Phase 2) into the workspace directory.</li>
          <li>Discover repositories under a workspace root (Phase 2).</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          {(settingsQuery.data?.onboardingCompleted ||
            (workspacesQuery.data && workspacesQuery.data.length > 0)) && (
            <Button variant="secondary" onClick={continueToDashboard} loading={busy}>
              Continue to dashboard
            </Button>
          )}
          <Button variant="ghost" onClick={() => setView("settings")}>
            Open settings
          </Button>
        </div>
        {error ? (
          <p className="mt-3 text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </div>
  );
}
