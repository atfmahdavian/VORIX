import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, LoadingState, cn } from "@gitmanager/ui";
import type { AppLocale, PullStrategy, ThemePreference } from "@gitmanager/shared-types";
import { branding } from "@gitmanager/design-tokens";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { GitProfileCard } from "@/components/repository/GitProfileCard";
import { GithubAuthPanel } from "@/components/settings/GithubAuthPanel";
import { SettingsAccountPanel } from "@/components/settings/SettingsAccountPanel";
import {
  queryKeys,
  useDiagnosticsQuery,
  useGitQuery,
  useGlobalIdentityQuery,
  useRepositoryIdentityQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
} from "@/hooks/queries";
import { APP_LOCALES, applyDocumentLocale } from "@/i18n";
import { InvokeError, isTauriRuntime } from "@/lib/invoke";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";
import { useUpdateStore } from "@/stores/update-store";
import { useQueryClient } from "@tanstack/react-query";

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const settingsQuery = useSettingsQuery();
  const gitQuery = useGitQuery();
  const diagnosticsQuery = useDiagnosticsQuery(true);
  const updateSettings = useUpdateSettingsMutation();
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const startGuidedTour = useUiStore((s) => s.startGuidedTour);
  const repoIdentityQuery = useRepositoryIdentityQuery(activeRepositoryId);
  const globalIdentityQuery = useGlobalIdentityQuery(!activeRepositoryId);
  const identityQuery = activeRepositoryId ? repoIdentityQuery : globalIdentityQuery;
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);

  const [theme, setTheme] = useState<ThemePreference>("system");
  const [locale, setLocale] = useState<AppLocale>("en");
  const [gitPath, setGitPath] = useState("");
  const [pullStrategy, setPullStrategy] = useState<PullStrategy>("ff-only");
  const [externalEditor, setExternalEditor] = useState("");
  const [identityName, setIdentityName] = useState("");
  const [identityEmail, setIdentityEmail] = useState("");
  const [identityGlobal, setIdentityGlobal] = useState(true);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [gitSaveBusy, setGitSaveBusy] = useState(false);
  const [gitSaveError, setGitSaveError] = useState<string | null>(null);
  const [gitSaveOk, setGitSaveOk] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const currentAppVersion = useUpdateStore((s) => s.currentVersion);

  useEffect(() => {
    if (!settingsQuery.data) return;
    setTheme(settingsQuery.data.theme);
    setLocale(settingsQuery.data.locale ?? "en");
    setGitPath(settingsQuery.data.gitExecutablePath ?? "");
    setPullStrategy(settingsQuery.data.pullStrategy ?? "ff-only");
    setExternalEditor(settingsQuery.data.externalEditorPath ?? "");
  }, [settingsQuery.data]);

  useEffect(() => {
    if (!identityQuery.data) return;
    setIdentityName(identityQuery.data.name ?? "");
    setIdentityEmail(identityQuery.data.email ?? "");
    setIdentityGlobal(
      !activeRepositoryId || identityQuery.data.scope === "global",
    );
  }, [identityQuery.data, activeRepositoryId]);

  const persistLocale = async (next: AppLocale) => {
    setLocale(next);
    await i18n.changeLanguage(next);
    applyDocumentLocale(next);
    await updateSettings.mutateAsync({ locale: next });
    showFeedback("success", t("settings.language.updated"));
  };

  const persistTheme = async (next: ThemePreference) => {
    setTheme(next);
    applyTheme(resolveTheme(next));
    await updateSettings.mutateAsync({
      theme: next,
      gitExecutablePath: settingsQuery.data?.gitExecutablePath ?? null,
    });
    showFeedback("success", t("settings.appearance.updated"));
  };

  const saveGitSettings = async (override?: {
    gitExecutablePath?: string | null;
    pullStrategy?: PullStrategy;
    externalEditorPath?: string | null;
  }) => {
    setGitSaveBusy(true);
    setGitSaveError(null);
    setGitSaveOk(false);
    try {
      const nextPath =
        override && "gitExecutablePath" in override
          ? override.gitExecutablePath ?? null
          : gitPath.trim()
            ? gitPath.trim()
            : null;
      const nextStrategy = override?.pullStrategy ?? pullStrategy;
      const nextEditor =
        override && "externalEditorPath" in override
          ? override.externalEditorPath ?? null
          : externalEditor.trim()
            ? externalEditor.trim()
            : null;

      await updateSettings.mutateAsync({
        gitExecutablePath: nextPath,
        pullStrategy: nextStrategy,
        externalEditorPath: nextEditor,
      });
      if (override?.pullStrategy) setPullStrategy(override.pullStrategy);
      if (override && "gitExecutablePath" in override) {
        setGitPath(override.gitExecutablePath ?? "");
      }
      if (override && "externalEditorPath" in override) {
        setExternalEditor(override.externalEditorPath ?? "");
      }
      await gitQuery.refetch();
      await diagnosticsQuery.refetch();
      setGitSaveOk(true);
      showFeedback("success", t("settings.git.saved"));
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("settings.git.failedDetails");
      setGitSaveError(details);
      showFeedback("error", t("settings.git.failed"), details);
    } finally {
      setGitSaveBusy(false);
    }
  };

  const saveIdentity = async () => {
    setIdentityBusy(true);
    setIdentityError(null);
    try {
      const payload = {
        name: identityName.trim() ? identityName.trim() : null,
        email: identityEmail.trim() ? identityEmail.trim() : null,
        global: !activeRepositoryId || identityGlobal,
      };
      if (activeRepositoryId) {
        await nativeApi.setRepositoryIdentity(activeRepositoryId, payload);
        await queryClient.invalidateQueries({
          queryKey: queryKeys.repositoryIdentity(activeRepositoryId),
        });
      } else {
        await nativeApi.setGlobalIdentity(payload);
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.globalIdentity });
      showFeedback("success", t("settings.identity.saved"));
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("settings.identity.failedDetails");
      setIdentityError(details);
      showFeedback("error", t("settings.identity.failed"), details);
    } finally {
      setIdentityBusy(false);
    }
  };

  if (settingsQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingState label={t("settings.loading")} />
      </div>
    );
  }

  const gitReady = Boolean(gitQuery.data?.installed);

  return (
    <div className="relative flex h-full flex-col overflow-auto forge-scroll">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="gm-settings-atmosphere absolute inset-0" />
        <div className="gm-settings-orb gm-settings-orb-a" />
        <div className="gm-settings-orb gm-settings-orb-b" />
        <div className="gm-settings-grid absolute inset-0 opacity-[0.35]" />
        <CartoonSpiderCorners uid="settings" density="single" />
      </div>

      <header className="relative shrink-0 px-6 pb-2 pt-7">
        <VorixMotionArt
          variant="eclipse"
          className="pointer-events-none absolute end-4 top-0 h-32 w-32 opacity-40 sm:end-10"
          title="Eclipse — appearance and identity"
        />
        <div
          className="gm-rise relative mx-auto w-full max-w-5xl"
          style={{ "--gm-rise-delay": "0ms" } as CSSProperties}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)] backdrop-blur-md">
            <span
              className="gm-pulse-dot size-1.5 rounded-full"
              style={{ background: "var(--gradient-brand)" }}
            />
            {t("settings.eyebrow")}
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--color-text)]">
            {t("settings.title")}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--color-text-muted)]">
            {t("settings.subtitle", { name: branding.displayName })}
          </p>
          <VorixMotionArt
            variant="system"
            className="mt-3 size-14 opacity-80"
            title="Identity orbit"
          />
        </div>
      </header>

      <div className="relative mx-auto grid w-full max-w-5xl gap-5 px-6 pb-10 pt-4 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
        <SettingsSection
          index={1}
          eyebrow={t("settings.language.eyebrow")}
          title={t("settings.language.title")}
          purpose={t("settings.language.purpose")}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {APP_LOCALES.map((code) => {
              const active = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => void persistLocale(code)}
                  className={cn(
                    "rounded-[var(--radius-lg)] border px-3 py-2.5 text-start transition-all duration-300 ease-[var(--motion-ease)]",
                    active
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] shadow-[var(--shadow-sm)]"
                      : "border-[var(--color-border)] bg-[var(--color-bg)]/60 hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-md)]",
                  )}
                >
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    {t(`languages.${code}`)}
                  </p>
                  <p className="mt-0.5 forge-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
                    {code}
                  </p>
                </button>
              );
            })}
          </div>
        </SettingsSection>

        <SettingsSection
          index={2}
          eyebrow={t("settings.appearance.eyebrow")}
          title={t("settings.appearance.title")}
          purpose={t("settings.appearance.purpose")}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  id: "system" as const,
                  label: t("settings.appearance.system"),
                  hint: t("settings.appearance.systemHint"),
                  preview: "gm-theme-preview-system",
                },
                {
                  id: "light" as const,
                  label: t("settings.appearance.light"),
                  hint: t("settings.appearance.lightHint"),
                  preview: "gm-theme-preview-light",
                },
                {
                  id: "dark" as const,
                  label: t("settings.appearance.dark"),
                  hint: t("settings.appearance.darkHint"),
                  preview: "gm-theme-preview-dark",
                },
              ] as const
            ).map((option) => {
              const active = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => void persistTheme(option.id)}
                  className={cn(
                    "group relative overflow-hidden rounded-[var(--radius-lg)] border p-3 text-start transition-all duration-300 ease-[var(--motion-ease)]",
                    active
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] shadow-[var(--shadow-sm)]"
                      : "border-[var(--color-border)] bg-[var(--color-bg)]/60 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-md)]",
                  )}
                >
                  <div
                    className={cn(
                      "mb-3 h-16 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]",
                      option.preview,
                    )}
                  >
                    <div className="gm-theme-preview-shine" />
                  </div>
                  <p className="text-xs font-semibold text-[var(--color-text)]">{option.label}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-text-subtle)]">{option.hint}</p>
                  {active ? (
                    <span className="absolute end-2.5 top-2.5 flex size-5 items-center justify-center rounded-full bg-[var(--color-accent)] text-[10px] font-bold text-[var(--color-accent-contrast)]">
                      ✓
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </SettingsSection>

        <SettingsSection
          index={3}
          eyebrow={t("settings.guide.eyebrow")}
          title={t("settings.guide.title")}
          purpose={t("settings.guide.purpose")}
        >
          <p className="mb-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {t("settings.guide.body")}
          </p>
          <Button
            size="sm"
            onClick={() => {
              startGuidedTour();
              showFeedback(
                "info",
                t("settings.guide.startedTitle"),
                t("settings.guide.startedBody"),
              );
            }}
          >
            {t("settings.guide.start")}
          </Button>
          <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              {t("settings.guide.handbookTitle")}
            </p>
            <ul className="mt-2 space-y-2">
              {(
                t("settings.guide.handbook", { returnObjects: true }) as string[]
              ).map((item) => (
                <li
                  key={item.slice(0, 32)}
                  className="flex gap-2 text-[12px] leading-relaxed text-[var(--color-text-muted)]"
                >
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-accent)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </SettingsSection>

        <SettingsSection
          index={4}
          eyebrow={t("settings.git.eyebrow")}
          title={t("settings.git.title")}
          purpose={t("settings.git.purpose", { name: branding.displayName })}
          tourId="tour-settings-git"
        >
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
                gitReady
                  ? "bg-[var(--color-success-muted)] text-[var(--color-success)]"
                  : "bg-[var(--color-danger-muted)] text-[var(--color-danger)]",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  gitReady ? "gm-pulse-dot bg-[var(--color-success)]" : "bg-[var(--color-danger)]",
                )}
              />
              {gitQuery.isLoading
                ? t("settings.git.checking")
                : gitReady
                  ? t("settings.git.detected")
                  : t("settings.git.notFound")}
            </span>
            {gitReady && gitQuery.data?.version ? (
              <span className="forge-mono text-[11px] text-[var(--color-text-subtle)]">
                {gitQuery.data.version}
              </span>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              disabled={gitQuery.isFetching}
              onClick={() => void gitQuery.refetch()}
            >
              Recheck
            </Button>
          </div>
          {gitReady && gitQuery.data?.executablePath ? (
            <p className="mb-3 truncate rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/80 px-3 py-2 forge-mono text-[11px] text-[var(--color-text-subtle)]">
              {t("settings.git.using", { path: gitQuery.data.executablePath })}
            </p>
          ) : (
            <div className="mb-3 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] px-3 py-2 text-[11px] text-[var(--color-text-muted)]">
              <p className="font-medium text-[var(--color-warning)]">
                Git was not found on PATH for this app.
              </p>
              <p className="mt-1">
                Pick a common path below, or paste the result of{" "}
                <span className="forge-mono">which git</span> from Terminal, then Save.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[
                  "/opt/homebrew/bin/git",
                  "/usr/local/bin/git",
                  "/usr/bin/git",
                ].map((path) => (
                  <Button
                    key={path}
                    size="sm"
                    variant="secondary"
                    disabled={gitSaveBusy}
                    onClick={() => {
                      setGitPath(path);
                      void saveGitSettings({ gitExecutablePath: path });
                    }}
                  >
                    Use {path}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <Input
            label={t("settings.git.customPath")}
            placeholder={t("settings.git.pathPlaceholder")}
            value={gitPath}
            onChange={(event) => {
              setGitPath(event.target.value);
              setGitSaveOk(false);
            }}
            hint={t("settings.git.pathHint")}
          />
          <label className="mt-4 block text-[11px] font-medium text-[var(--color-text-muted)]">
            Pull strategy
            <select
              className="mt-1.5 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-text)]"
              value={pullStrategy}
              disabled={gitSaveBusy}
              onChange={(event) => {
                const next = event.target.value as PullStrategy;
                setPullStrategy(next);
                void saveGitSettings({ pullStrategy: next });
              }}
            >
              <option value="ff-only">Fast-forward only (safest)</option>
              <option value="merge">Merge commit when diverged</option>
              <option value="rebase">Rebase onto upstream</option>
            </select>
            <span className="mt-1 block text-[10px] text-[var(--color-text-subtle)]">
              Saves as soon as you change it.
            </span>
          </label>
          <Input
            className="mt-3"
            label="External editor command"
            placeholder="code / cursor / subl / absolute path"
            value={externalEditor}
            onChange={(event) => {
              setExternalEditor(event.target.value);
              setGitSaveOk(false);
            }}
            hint="Used by Open → Editor. Leave empty to auto-detect. Click Save to persist."
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" loading={gitSaveBusy} onClick={() => void saveGitSettings()}>
              Save Git settings
            </Button>
            {gitSaveOk ? (
              <span className="text-[11px] text-[var(--color-success)]">{t("common.saved")}</span>
            ) : null}
            {gitSaveError ? (
              <span className="text-[11px] text-[var(--color-danger)]" role="alert">
                {gitSaveError}
              </span>
            ) : null}
          </div>
        </SettingsSection>

        <SettingsSection
          index={5}
          eyebrow={t("settings.github.eyebrow")}
          title={t("settings.github.title")}
          purpose={t("settings.github.purpose")}
          tourId="tour-settings-github"
        >
          <GithubAuthPanel />
        </SettingsSection>

        <SettingsSection
          index={6}
          eyebrow={t("settings.identity.eyebrow")}
          title={t("settings.identity.title")}
          purpose={t("settings.identity.purpose")}
          tourId="tour-settings-identity"
        >
          <div className="space-y-4">
            <GitProfileCard
              identity={
                identityQuery.data ?? {
                  name: identityName || null,
                  email: identityEmail || null,
                  scope: !activeRepositoryId || identityGlobal ? "global" : "local",
                }
              }
              loading={identityQuery.isLoading}
            />
            {identityQuery.isLoading ? (
              <LoadingState label={t("settings.identity.loading")} />
            ) : (
              <div className="space-y-3">
                {!activeRepositoryId ? (
                  <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {t("settings.identity.globalHint")}
                  </p>
                ) : null}
                <Input
                  label={t("settings.identity.name")}
                  value={identityName}
                  onChange={(event) => setIdentityName(event.target.value)}
                />
                <Input
                  label={t("settings.identity.email")}
                  value={identityEmail}
                  onChange={(event) => setIdentityEmail(event.target.value)}
                />
                {activeRepositoryId ? (
                  <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                    <input
                      type="checkbox"
                      checked={identityGlobal}
                      onChange={(event) => setIdentityGlobal(event.target.checked)}
                    />
                    {t("settings.identity.alsoGlobal")}
                  </label>
                ) : null}
                {identityError ? (
                  <p className="text-xs text-[var(--color-danger)]" role="alert">
                    {identityError}
                  </p>
                ) : null}
                <Button size="sm" onClick={() => void saveIdentity()} loading={identityBusy}>
                  {t("settings.identity.save")}
                </Button>
              </div>
            )}
          </div>
        </SettingsSection>

        <SettingsUpdatesSection index={7} />

        <SettingsSection
          index={8}
          eyebrow={t("settings.about.eyebrow")}
          title={t("settings.about.title")}
          purpose={t("settings.about.purpose", { name: branding.displayName })}
        >
          <p className="mb-4 text-[12px] leading-relaxed text-[var(--color-text-muted)]">
            {t("settings.about.summary", { name: branding.displayName })}
          </p>
          <dl className="space-y-2 text-xs">
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-24 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.app")}
              </dt>
              <dd className="font-medium text-[var(--color-text)]">{branding.displayName}</dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-24 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.version")}
              </dt>
              <dd className="font-medium text-[var(--color-text)]">
                v{currentAppVersion ?? "…"}
              </dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-24 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.github")}
              </dt>
              <dd className="min-w-0">
                <a
                  href={branding.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all font-medium text-[var(--color-accent)] underline-offset-2 hover:underline"
                  onClick={(event) => {
                    if (!isTauriRuntime()) return;
                    event.preventDefault();
                    void import("@tauri-apps/plugin-opener")
                      .then(({ openUrl }) => openUrl(branding.repositoryUrl))
                      .catch(() => {
                        window.open(branding.repositoryUrl, "_blank", "noopener,noreferrer");
                      });
                  }}
                >
                  {branding.repositoryUrl}
                </a>
              </dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-24 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.designedBy")}
              </dt>
              <dd className="font-medium text-[var(--color-text)]">{branding.designer}</dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-24 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.id")}
              </dt>
              <dd className="min-w-0 truncate forge-mono text-[var(--color-text-muted)]">
                {branding.appIdentifier}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            className="mt-4 text-[11px] font-medium text-[var(--color-accent)] transition-opacity hover:opacity-80"
            onClick={() => setShowDiagnostics((value) => !value)}
          >
            {showDiagnostics
              ? t("settings.about.hideDiagnostics")
              : t("settings.about.showDiagnostics")}
          </button>
          {showDiagnostics && diagnosticsQuery.data ? (
            <dl className="gm-rise mt-3 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-[var(--color-border)] pt-3 text-[11px]">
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
        </SettingsSection>
        </div>

        <SettingsAccountPanel
          className="order-first lg:order-none lg:sticky lg:top-4"
          identity={
            identityQuery.data ?? {
              name: identityName || null,
              email: identityEmail || null,
              scope: !activeRepositoryId || identityGlobal ? "global" : "local",
            }
          }
        />
      </div>
    </div>
  );
}

function SettingsUpdatesSection({ index }: { index: number }) {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const currentVersion = useUpdateStore((s) => s.currentVersion);
  const remote = useUpdateStore((s) => s.remote);
  const nativeUpdate = useUpdateStore((s) => s.nativeUpdate);
  const lastCheckedAt = useUpdateStore((s) => s.lastCheckedAt);
  const error = useUpdateStore((s) => s.error);
  const check = useUpdateStore((s) => s.check);
  const installOrDownload = useUpdateStore((s) => s.installOrDownload);
  const openReleasePage = useUpdateStore((s) => s.openReleasePage);

  const statusLabel =
    phase === "checking"
      ? t("settings.updates.checking")
      : phase === "available"
        ? t("settings.updates.available")
        : phase === "upToDate"
          ? t("settings.updates.upToDate")
          : phase === "error"
            ? error ?? t("update.failed")
            : t("settings.updates.never");

  return (
    <SettingsSection
      index={index}
      eyebrow={t("settings.updates.eyebrow")}
      title={t("settings.updates.title")}
      purpose={t("settings.updates.purpose")}
      tourId="tour-settings-updates"
    >
      <dl className="space-y-2 text-xs">
        <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
          <dt className="w-28 shrink-0 text-[var(--color-text-subtle)]">
            {t("settings.updates.current")}
          </dt>
          <dd className="font-medium text-[var(--color-text)]">
            v{currentVersion ?? "…"}
          </dd>
        </div>
        <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
          <dt className="w-28 shrink-0 text-[var(--color-text-subtle)]">
            {t("settings.updates.latest")}
          </dt>
          <dd className="font-medium text-[var(--color-text)]">
            {remote?.version ? `v${remote.version}` : "—"}
          </dd>
        </div>
        <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
          <dt className="w-28 shrink-0 text-[var(--color-text-subtle)]">
            {t("settings.updates.lastChecked")}
          </dt>
          <dd className="text-[var(--color-text-muted)]">
            {lastCheckedAt
              ? new Date(lastCheckedAt).toLocaleString()
              : t("settings.updates.never")}
          </dd>
        </div>
        <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
          <dt className="w-28 shrink-0 text-[var(--color-text-subtle)]">Status</dt>
          <dd
            className={cn(
              "font-medium",
              phase === "available"
                ? "text-[var(--color-accent)]"
                : phase === "error"
                  ? "text-[var(--color-danger)]"
                  : "text-[var(--color-text)]",
            )}
          >
            {statusLabel}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          loading={phase === "checking"}
          onClick={() => void check({ force: true })}
        >
          {t("settings.updates.check")}
        </Button>
        {phase === "available" ? (
          <Button size="sm" onClick={() => void installOrDownload()}>
            {nativeUpdate
              ? t("settings.updates.install")
              : t("settings.updates.download")}
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => void openReleasePage()}>
          {t("settings.updates.openReleases")}
        </Button>
      </div>
      {!isTauriRuntime() ? (
        <p className="mt-3 text-[11px] text-[var(--color-text-subtle)]">
          {t("settings.updates.desktopOnlyHint")}
        </p>
      ) : null}
    </SettingsSection>
  );
}

function SettingsSection({
  index,
  eyebrow,
  title,
  purpose,
  children,
  tourId,
}: {
  index: number;
  eyebrow: string;
  title: string;
  purpose: string;
  children: ReactNode;
  tourId?: string;
}) {
  return (
    <section
      data-tour={tourId}
      className="gm-rise gm-settings-card group relative overflow-hidden rounded-[calc(var(--radius-xl)+2px)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/85 px-5 py-5 shadow-[var(--shadow-sm)] backdrop-blur-md transition-transform duration-300 ease-[var(--motion-ease)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
      style={{ "--gm-rise-delay": `${80 + index * 70}ms` } as CSSProperties}
    >
      <div className="gm-settings-card-sheen pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      <div className="relative">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent)]">
            {eyebrow}
          </p>
          <span className="forge-mono text-[10px] text-[var(--color-text-subtle)]">
            0{index}
          </span>
        </div>
        <h2 className="mt-1.5 text-base font-semibold tracking-tight text-[var(--color-text)]">
          {title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">{purpose}</p>
        <div className="mt-4">{children}</div>
      </div>
    </section>
  );
}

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
