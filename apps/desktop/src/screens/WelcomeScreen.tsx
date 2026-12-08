import { useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { branding } from "@gitmanager/design-tokens";
import { Button, LoadingState, cn } from "@gitmanager/ui";
import { BrandLogo } from "@/components/art/BrandLogo";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import { SpiderWebMark } from "@/components/art/SpiderWebMark";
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
  const { t } = useTranslation();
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
      const path = await nativeApi.selectDirectory(t("welcome.selectTitle"));
      if (path) setSelectedPath(path);
    } catch (err) {
      setError(
        err instanceof InvokeError ? err.message : t("welcome.pickerError"),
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
          : t("welcome.createFailed"),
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
  const folderName = selectedPath
    ? selectedPath.split(/[/\\]/).filter(Boolean).at(-1)
    : null;

  return (
    <div className="gm-welcome relative h-full overflow-auto forge-scroll">
      <div className="gm-welcome-plane" aria-hidden />
      <div className="gm-welcome-veil" aria-hidden />
      <div className="gm-welcome-grid" aria-hidden />
      <div className="gm-welcome-orbit" aria-hidden />

      <SpiderWebMark
        className="gm-welcome-mark"
        uid="welcome-web"
        rays={16}
        rings={8}
        title="VORIX welcome web"
      />
      <CartoonSpiderCorners uid="welcome" density="pair" />

      <div className="gm-welcome-layout">
        <header className="gm-welcome-hero">
          <div
            className="gm-welcome-lockup"
            style={{ "--gm-rise-delay": "0ms" } as CSSProperties}
          >
            <BrandLogo
              variant="lockup"
              className="gm-welcome-lockup-frame"
              title={branding.displayName}
            />
          </div>
          <p
            className="gm-welcome-eyebrow"
            style={{ "--gm-rise-delay": "40ms" } as CSSProperties}
          >
            {t("home.eyebrow")}
          </p>
          <h1
            className="gm-welcome-brand"
            style={{ "--gm-rise-delay": "70ms" } as CSSProperties}
          >
            {branding.displayName}
          </h1>
          <p
            className="gm-welcome-tagline"
            style={{ "--gm-rise-delay": "100ms" } as CSSProperties}
          >
            {t("brand.tagline")}
          </p>
          <p
            className="gm-welcome-lead"
            style={{ "--gm-rise-delay": "130ms" } as CSSProperties}
          >
            {t("welcome.setupBody")}
          </p>
          {isWebApiRuntime() ? (
            <p
              className="gm-welcome-runtime"
              style={{ "--gm-rise-delay": "160ms" } as CSSProperties}
            >
              {t("welcome.webEdition")}
            </p>
          ) : null}
        </header>

        <section
          className="gm-welcome-setup"
          style={{ "--gm-rise-delay": "180ms" } as CSSProperties}
          aria-labelledby="welcome-setup-title"
        >
          <div className="gm-welcome-setup-head">
            <div>
              <p className="gm-welcome-setup-kicker">{t("welcome.setupTitle")}</p>
              <h2 id="welcome-setup-title" className="gm-welcome-setup-title">
                {t("welcome.workspaceFolder")}
              </h2>
            </div>
            <StatusPill
              tone={
                gitQuery.isLoading ? "neutral" : gitReady ? "success" : "danger"
              }
            >
              {gitQuery.isLoading
                ? t("welcome.detectingGit")
                : gitReady
                  ? gitQuery.data?.version ?? t("welcome.gitReady")
                  : t("welcome.gitNotFound")}
            </StatusPill>
          </div>

          {!gitQuery.isLoading && !gitReady ? (
            <button
              type="button"
              className="gm-welcome-git-link"
              onClick={() => setView("settings")}
            >
              {t("welcome.setGitPath")}
            </button>
          ) : null}

          {gitQuery.isLoading ? <LoadingState label={t("welcome.checkingGit")} /> : null}

          <button
            type="button"
            className={cn(
              "gm-welcome-dropzone",
              selectedPath && "gm-welcome-dropzone--ready",
            )}
            onClick={() => void selectDirectory()}
            disabled={busy}
          >
            <span className="gm-welcome-dropzone-glyph" aria-hidden>
              {selectedPath ? "⌘" : "+"}
            </span>
            <span className="min-w-0 flex-1 text-start">
              {selectedPath ? (
                <>
                  <span className="block truncate text-sm font-semibold text-[var(--color-text)]">
                    {folderName}
                  </span>
                  <span className="mt-0.5 block truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                    {selectedPath}
                  </span>
                </>
              ) : (
                <>
                  <span className="block text-sm font-semibold text-[var(--color-text)]">
                    {t("welcome.chooseFolder")}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[var(--color-text-subtle)]">
                    {t("welcome.noFolder")}
                  </span>
                </>
              )}
            </span>
            {selectedPath ? (
              <span className="gm-welcome-change">{t("common.change")}</span>
            ) : null}
          </button>

          {error ? (
            <p className="text-xs text-[var(--color-danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="gm-welcome-actions">
            {selectedPath ? (
              <Button size="lg" loading={busy} onClick={() => void createWorkspace()}>
                {t("welcome.createWorkspace")}
              </Button>
            ) : (
              <Button size="lg" loading={busy} onClick={() => void selectDirectory()}>
                {t("welcome.chooseFolder")}
              </Button>
            )}
            {selectedPath ? (
              <Button
                variant="secondary"
                loading={busy}
                onClick={() => void selectDirectory()}
              >
                {t("welcome.chooseDifferent")}
              </Button>
            ) : null}
            {hasWorkspace || settingsQuery.data?.onboardingCompleted ? (
              <button
                type="button"
                className="gm-welcome-skip"
                disabled={busy}
                onClick={() => void continueToDashboard()}
              >
                {t("welcome.skipHome")}
              </button>
            ) : null}
          </div>
        </section>

        <ol
          className="gm-welcome-steps"
          style={{ "--gm-rise-delay": "240ms" } as CSSProperties}
        >
          <li>
            <span className="gm-welcome-step-n">01</span>
            <span className="gm-welcome-step-title">{t("welcome.step1Title")}</span>
            <span className="gm-welcome-step-body">{t("welcome.step1Body")}</span>
          </li>
          <li>
            <span className="gm-welcome-step-n">02</span>
            <span className="gm-welcome-step-title">{t("welcome.step2Title")}</span>
            <span className="gm-welcome-step-body">{t("welcome.step2Body")}</span>
          </li>
          <li>
            <span className="gm-welcome-step-n">03</span>
            <span className="gm-welcome-step-title">{t("welcome.step3Title")}</span>
            <span className="gm-welcome-step-body">{t("welcome.step3Body")}</span>
          </li>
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
        "gm-welcome-status",
        tone === "success" && "gm-welcome-status--ok",
        tone === "danger" && "gm-welcome-status--bad",
        tone === "neutral" && "gm-welcome-status--idle",
      )}
    >
      <span className="gm-welcome-status-dot" aria-hidden />
      {children}
    </span>
  );
}
