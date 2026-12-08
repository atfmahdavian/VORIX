import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, LoadingState, cn } from "@gitmanager/ui";
import { HelixMotionArt } from "@/components/art/HelixMotionArt";
import {
  queryKeys,
  useGitQuery,
  useSettingsQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { InvokeError, isWebApiRuntime } from "@/lib/invoke";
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
      const path = await nativeApi.selectDirectory("Select a workspace folder");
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
  const gitReady = Boolean(gitQuery.data?.installed);

  return (
    <div className="relative flex h-full overflow-auto forge-scroll">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{ background: "var(--gradient-glow)" }}
      />
      <HelixMotionArt
        variant="cosmos"
        className="opacity-95"
        title="Cosmos backdrop — your Git universe"
      />

      <div className="relative mx-auto flex w-full max-w-2xl flex-col justify-center gap-8 px-8 py-12">
        <header className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="relative flex size-14 shrink-0 items-center justify-center">
              <HelixMotionArt
                variant="galaxy"
                className="absolute inset-[-10px] size-[76px] opacity-90"
                title="Spiral galaxy — Helix identity"
              />
              <span
                className="relative z-[1] flex size-10 items-center justify-center rounded-[var(--radius-lg)] text-sm font-semibold text-white shadow-[var(--shadow-sm)]"
                style={{ background: "var(--gradient-brand)" }}
              >
                H
              </span>
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
                {branding.displayName}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">{branding.tagline}</p>
              <HelixMotionArt
                variant="constellation"
                className="mt-2 h-9 w-52 opacity-85"
                title="Constellation — connected repositories"
              />
              {isWebApiRuntime() ? (
                <p className="mt-1.5 text-[11px] text-[var(--color-accent)]">
                  Web edition — runs in the browser with a local Git API (no desktop install).
                </p>
              ) : null}
            </div>
          </div>
        </header>

        <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-[var(--shadow-md)]">
          <div className="border-b border-[var(--color-border)] px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              Set up workspace
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">
              Pick a root folder on disk. You will add repositories into it next.
            </p>
          </div>

          <div className="space-y-5 px-5 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                tone={
                  gitQuery.isLoading ? "neutral" : gitReady ? "success" : "danger"
                }
              >
                {gitQuery.isLoading
                  ? "Detecting Git…"
                  : gitReady
                    ? gitQuery.data?.version ?? "Git ready"
                    : "Git not found"}
              </StatusPill>
              {!gitQuery.isLoading && !gitReady ? (
                <button
                  type="button"
                  className="text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                  onClick={() => setView("settings")}
                >
                  Set Git path in Settings
                </button>
              ) : null}
            </div>

            {gitQuery.isLoading ? <LoadingState label="Checking Git installation…" /> : null}

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-[var(--color-text-subtle)]">
                Workspace folder
              </p>
              {selectedPath ? (
                <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5">
                  <p className="min-w-0 flex-1 truncate forge-mono text-[11px] text-[var(--color-text)]">
                    {selectedPath}
                  </p>
                  <button
                    type="button"
                    className="shrink-0 text-[11px] font-medium text-[var(--color-accent)] hover:underline"
                    onClick={() => void selectDirectory()}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)]/50 px-3 py-4">
                  <p className="text-xs text-[var(--color-text-subtle)]">
                    No folder selected yet.
                  </p>
                </div>
              )}
            </div>

            {error ? (
              <p className="text-xs text-[var(--color-danger)]" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!selectedPath ? (
                <Button loading={busy} onClick={() => void selectDirectory()}>
                  Choose folder
                </Button>
              ) : (
                <>
                  <Button loading={busy} onClick={() => void createWorkspace()}>
                    Create workspace
                  </Button>
                  <Button
                    variant="secondary"
                    loading={busy}
                    onClick={() => void selectDirectory()}
                  >
                    Choose different folder
                  </Button>
                </>
              )}
              {hasWorkspace || settingsQuery.data?.onboardingCompleted ? (
                <Button
                  variant="ghost"
                  loading={busy}
                  onClick={() => void continueToDashboard()}
                >
                  Skip to home
                </Button>
              ) : null}
            </div>
          </div>
        </section>

        <ol className="grid gap-3 sm:grid-cols-3">
          <StepCard step="1" title="Workspace" body="Choose a root folder on your machine." />
          <StepCard
            step="2"
            title="Repositories"
            body="Open one repo, or import a whole parent folder at once."
          />
          <StepCard step="3" title="Work" body="Review changes, commit, fetch, pull, and push." />
        </ol>
      </div>
    </div>
  );
}

function StatusPill({
  tone,
  children,
}: {
  tone: "neutral" | "success" | "danger";
  children: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium",
        tone === "success" &&
          "bg-[var(--color-success-muted)] text-[var(--color-success)]",
        tone === "danger" && "bg-[var(--color-danger-muted)] text-[var(--color-danger)]",
        tone === "neutral" &&
          "bg-[var(--color-bg-subtle)] text-[var(--color-text-subtle)]",
      )}
    >
      {children}
    </span>
  );
}

function StepCard({
  step,
  title,
  body,
}: {
  step: string;
  title: string;
  body: string;
}) {
  return (
    <li className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/80 px-4 py-3">
      <p className="forge-mono text-[10px] text-[var(--color-accent)]">{step}</p>
      <p className="mt-1 text-xs font-semibold text-[var(--color-text)]">{title}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-subtle)]">{body}</p>
    </li>
  );
}
