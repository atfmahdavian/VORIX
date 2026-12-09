import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, LoadingState, cn } from "@gitmanager/ui";
import type { AppLocale, PullStrategy, ThemePreference } from "@gitmanager/shared-types";
import { branding } from "@gitmanager/design-tokens";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import { VorixMotionArt } from "@/components/art/VorixMotionArt";
import { GitProfileCard } from "@/components/repository/GitProfileCard";
import {
  queryKeys,
  useDiagnosticsQuery,
  useGitQuery,
  useRepositoryIdentityQuery,
  useSettingsQuery,
  useUpdateSettingsMutation,
} from "@/hooks/queries";
import { APP_LOCALES, applyDocumentLocale } from "@/i18n";
import { InvokeError } from "@/lib/invoke";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";
import { useQueryClient } from "@tanstack/react-query";

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const settingsQuery = useSettingsQuery();
  const gitQuery = useGitQuery();
  const diagnosticsQuery = useDiagnosticsQuery(true);
  const updateSettings = useUpdateSettingsMutation();
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const startGuidedTour = useUiStore((s) => s.startGuidedTour);
  const identityQuery = useRepositoryIdentityQuery(activeRepositoryId);
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);

  const [theme, setTheme] = useState<ThemePreference>("system");
  const [locale, setLocale] = useState<AppLocale>("en");
  const [gitPath, setGitPath] = useState("");
  const [pullStrategy, setPullStrategy] = useState<PullStrategy>("ff-only");
  const [externalEditor, setExternalEditor] = useState("");
  const [identityName, setIdentityName] = useState("");
  const [identityEmail, setIdentityEmail] = useState("");
  const [identityGlobal, setIdentityGlobal] = useState(false);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [gitSaveBusy, setGitSaveBusy] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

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
    setIdentityGlobal(identityQuery.data.scope === "global");
  }, [identityQuery.data]);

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

  const saveGitPath = async () => {
    setGitSaveBusy(true);
    try {
      await updateSettings.mutateAsync({
        theme,
        gitExecutablePath: gitPath.trim() ? gitPath.trim() : null,
        pullStrategy,
        externalEditorPath: externalEditor.trim() ? externalEditor.trim() : null,
      });
      await gitQuery.refetch();
      await diagnosticsQuery.refetch();
      showFeedback("success", t("settings.git.saved"));
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : t("settings.git.failedDetails");
      showFeedback("error", t("settings.git.failed"), details);
    } finally {
      setGitSaveBusy(false);
    }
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
      showFeedback("success", t("settings.identity.saved"));
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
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
          className="pointer-events-none absolute end-4 top-0 h-32 w-32 opacity-75 sm:end-10"
          title="Eclipse — appearance and identity"
        />
        <div
          className="gm-rise relative mx-auto w-full max-w-2xl"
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

      <div className="relative mx-auto flex w-full max-w-2xl flex-col gap-4 px-6 pb-10 pt-4">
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
          </div>
          {gitReady && gitQuery.data?.executablePath ? (
            <p className="mb-3 truncate rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)]/80 px-3 py-2 forge-mono text-[11px] text-[var(--color-text-subtle)]">
              {t("settings.git.using", { path: gitQuery.data.executablePath })}
            </p>
          ) : null}
          <Input
            label={t("settings.git.customPath")}
            placeholder={t("settings.git.pathPlaceholder")}
            value={gitPath}
            onChange={(event) => setGitPath(event.target.value)}
            hint={t("settings.git.pathHint")}
          />
          <label className="mt-4 block text-[11px] font-medium text-[var(--color-text-muted)]">
            Pull strategy
            <select
              className="mt-1.5 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-text)]"
              value={pullStrategy}
              onChange={(event) => setPullStrategy(event.target.value as PullStrategy)}
            >
              <option value="ff-only">Fast-forward only (safest)</option>
              <option value="merge">Merge commit when diverged</option>
              <option value="rebase">Rebase onto upstream</option>
            </select>
          </label>
          <Input
            className="mt-3"
            label="External editor command"
            placeholder="code / cursor / subl / absolute path"
            value={externalEditor}
            onChange={(event) => setExternalEditor(event.target.value)}
            hint="Used by Open → Editor. Leave empty to auto-detect."
          />
          <div className="mt-3">
            <Button size="sm" loading={gitSaveBusy} onClick={() => void saveGitPath()}>
              {t("settings.git.savePath")}
            </Button>
          </div>
        </SettingsSection>

        <SettingsSection
          index={5}
          eyebrow={t("settings.identity.eyebrow")}
          title={t("settings.identity.title")}
          purpose={t("settings.identity.purpose")}
          tourId="tour-settings-identity"
        >
          {!activeRepositoryId ? (
            <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg)]/40 px-4 py-5">
              <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                {t("settings.identity.needRepo")}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <GitProfileCard
                identity={
                  identityQuery.data ?? {
                    name: identityName || null,
                    email: identityEmail || null,
                    scope: identityGlobal ? "global" : "local",
                  }
                }
                loading={identityQuery.isLoading}
              />
              {identityQuery.isLoading ? (
                <LoadingState label={t("settings.identity.loading")} />
              ) : (
                <div className="space-y-3">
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
                  <label className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                    <input
                      type="checkbox"
                      checked={identityGlobal}
                      onChange={(event) => setIdentityGlobal(event.target.checked)}
                    />
                    {t("settings.identity.alsoGlobal")}
                  </label>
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
          )}
        </SettingsSection>

        <SettingsSection
          index={6}
          eyebrow={t("settings.about.eyebrow")}
          title={t("settings.about.title")}
          purpose={t("settings.about.purpose", { name: branding.displayName })}
        >
          <dl className="space-y-2 text-xs">
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-20 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.app")}
              </dt>
              <dd className="font-medium text-[var(--color-text)]">{branding.displayName}</dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-20 shrink-0 text-[var(--color-text-subtle)]">
                {t("settings.about.repo")}
              </dt>
              <dd className="font-medium text-[var(--color-text)]">{branding.repositoryName}</dd>
            </div>
            <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg-subtle)]/70 px-3 py-2">
              <dt className="w-20 shrink-0 text-[var(--color-text-subtle)]">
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
    </div>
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
