import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GitIdentity, GithubAuthStatus } from "@gitmanager/shared-types";
import { Button, cn } from "@gitmanager/ui";
import { useQueryClient } from "@tanstack/react-query";
import { GitProfileAvatar } from "@/components/repository/GitProfileCard";
import { queryKeys, useGithubAccountQuery, useSettingsQuery } from "@/hooks/queries";
import { useUiStore } from "@/stores/ui-store";
import { openExternal } from "@/lib/app-update";
import { nativeApi } from "@/services/native";

const signedOutAuth = (): GithubAuthStatus => ({
  loggedIn: false,
  account: null,
  protocol: null,
  detail: null,
  cliInstalled: false,
});

function memberSince(value: string | null | undefined): string | null {
  if (!value) return null;
  const year = new Date(value).getFullYear();
  return Number.isFinite(year) ? String(year) : null;
}

export function SettingsAccountPanel({
  identity,
  className,
}: {
  identity?: GitIdentity | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [auth, setAuth] = useState<GithubAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const accountQuery = useGithubAccountQuery();
  const account = accountQuery.data ?? null;
  const settingsQuery = useSettingsQuery();
  const setProfileEditorOpen = useUiStore((s) => s.setProfileEditorOpen);
  const avatarOverride = settingsQuery.data?.avatarDataUrl ?? null;

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      setAuth(await nativeApi.getGithubAuthStatus());
    } catch {
      setAuth(signedOutAuth());
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const signedIn = Boolean(account || auth?.loggedIn);
  // `gh auth status` gives the login even when the network is down; the
  // avatar and profile fields then stay empty instead of being invented.
  const login = account?.login ?? auth?.account?.replace(/^@/, "") ?? null;
  const displayName = account
    ? account.name || account.login
    : login ||
      (authLoading
        ? t("settings.account.loading")
        : t("settings.account.guest"));
  const gitName = identity?.name?.trim() || null;
  const gitEmail = identity?.email?.trim() || null;

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await nativeApi.logoutGithub();
    } catch {
      // Keep the panel usable even when the CLI is unavailable.
    } finally {
      await queryClient.invalidateQueries({ queryKey: queryKeys.githubAccount() });
      await refreshAuth();
      setSigningOut(false);
    }
  };

  const scrollToGithubSection = () => {
    document
      .querySelector('[data-tour="tour-settings-github"]')
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const meta = account
    ? [
        account.company,
        account.location,
        account.publicRepos
          ? `${account.publicRepos} ${t("settings.account.repos", { defaultValue: "repos" })}`
          : null,
        account.followers
          ? `${account.followers} ${t("settings.account.followers", { defaultValue: "followers" })}`
          : null,
        memberSince(account.createdAt)
          ? t("settings.account.since", {
              defaultValue: "since {{year}}",
              year: memberSince(account.createdAt),
            })
          : null,
      ].filter((value): value is string => Boolean(value))
    : [];

  return (
    <aside
      className={cn(
        "gm-settings-account pointer-events-auto w-full max-w-[17.5rem] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]/92 shadow-[var(--shadow-md)] backdrop-blur-md",
        className,
      )}
      aria-label={t("settings.account.panelAria")}
    >
      <div className="relative px-3.5 pb-3.5 pt-3.5">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-80"
          style={{
            background:
              "radial-gradient(ellipse 90% 120% at 10% 0%, color-mix(in srgb, var(--color-accent) 22%, transparent), transparent 70%)",
          }}
          aria-hidden
        />

        <p className="relative text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)]">
          {signedIn
            ? t("settings.account.githubAccount", { defaultValue: "GitHub account" })
            : t("settings.account.notLinked", { defaultValue: "GitHub not linked" })}
        </p>

        <div className="relative mt-2.5 flex items-start gap-3">
          <GitProfileAvatar
            name={displayName}
            login={login}
            avatarUrl={avatarOverride ?? account?.avatarUrl}
            size="lg"
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="truncate text-[13px] font-semibold tracking-tight text-[var(--color-text)]">
              {displayName}
            </p>
            {account ? (
              <button
                type="button"
                className="mt-0.5 block max-w-full truncate text-start text-[11px] text-[var(--color-accent)] hover:underline"
                onClick={() => void openExternal(account.htmlUrl)}
              >
                @{account.login}
              </button>
            ) : login ? (
              <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-subtle)]">@{login}</p>
            ) : (
              <p className="mt-0.5 text-[11px] text-[var(--color-text-subtle)]">
                {auth?.cliInstalled === false
                  ? t("settings.account.cliMissing", {
                      defaultValue: "GitHub CLI (gh) not found",
                    })
                  : t("settings.account.noGithub")}
              </p>
            )}
            <span
              className={cn(
                "mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium",
                signedIn
                  ? "bg-[var(--color-success-muted)] text-[var(--color-success)]"
                  : "bg-[var(--color-bg-muted)] text-[var(--color-text-subtle)]",
              )}
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  signedIn ? "gm-pulse-dot bg-[var(--color-success)]" : "bg-current",
                )}
              />
              {signedIn
                ? t("settings.account.signedIn")
                : t("settings.account.signedOut")}
            </span>
          </div>
        </div>

        {account?.bio ? (
          <p className="relative mt-3 line-clamp-3 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            {account.bio}
          </p>
        ) : null}

        {meta.length > 0 ? (
          <p className="relative mt-2 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
            {meta.join(" · ")}
          </p>
        ) : null}

        <div className="relative mt-3 flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => setProfileEditorOpen(true)}>
            {t("profile.open")}
          </Button>
          {account ? (
            <Button size="sm" variant="secondary" onClick={() => void openExternal(account.htmlUrl)}>
              {t("settings.account.openGithub")}
            </Button>
          ) : null}
          {signedIn ? (
            <Button
              size="sm"
              variant="secondary"
              loading={signingOut}
              onClick={() => void handleSignOut()}
            >
              {t("settings.account.signOut", { defaultValue: "Sign out" })}
            </Button>
          ) : (
            <Button size="sm" onClick={scrollToGithubSection}>
              {t("settings.account.connect")}
            </Button>
          )}
        </div>

        <div className="relative mt-3.5 border-t border-[var(--color-border)] pt-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-subtle)]">
            {t("settings.account.commitIdentity", { defaultValue: "Commit identity" })}
          </p>
          <p className="mt-1.5 truncate text-[12px] font-medium text-[var(--color-text)]">
            {gitName || t("settings.account.identityMissing", { defaultValue: "Not set" })}
          </p>
          <p className="truncate text-[11px] text-[var(--color-text-muted)]">
            {gitEmail || t("settings.account.identityMissingEmail", { defaultValue: "No email" })}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
            {t("settings.account.identityHint", {
              defaultValue: "Your commits are authored with this local Git identity.",
            })}
          </p>
        </div>
      </div>
    </aside>
  );
}
