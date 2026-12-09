import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GitIdentity, GithubAuthStatus } from "@gitmanager/shared-types";
import { Button, cn } from "@gitmanager/ui";
import { GitProfileAvatar } from "@/components/repository/GitProfileCard";
import { useGithubProfileQuery } from "@/hooks/queries";
import { openExternal } from "@/lib/app-update";
import { profileFromLoginOrEmail } from "@/lib/github-profile";
import { nativeApi } from "@/services/native";

export function SettingsAccountPanel({
  identity,
  className,
}: {
  identity?: GitIdentity | null;
  className?: string;
}) {
  const { t } = useTranslation();
  const [auth, setAuth] = useState<GithubAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      setAuth(await nativeApi.getGithubAuthStatus());
    } catch {
      setAuth({
        loggedIn: false,
        account: null,
        protocol: null,
        detail: null,
        cliInstalled: false,
      });
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const signedIn = Boolean(auth?.loggedIn && auth.account);
  const profileQuery = useGithubProfileQuery({
    login: auth?.account,
    email: identity?.email,
    enabled: Boolean(auth?.account || identity?.email),
  });

  const hint = profileFromLoginOrEmail({
    login: auth?.account,
    email: identity?.email,
    name: identity?.name,
  });
  const profile = profileQuery.data ?? hint;

  const displayName =
    profile?.name || identity?.name || auth?.account || t("settings.account.guest");
  const handle = profile?.login ? `@${profile.login}` : identity?.email || null;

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

        <div className="relative flex items-start gap-3">
          <GitProfileAvatar
            name={displayName}
            email={identity?.email}
            login={profile?.login || auth?.account}
            avatarUrl={profile?.avatarUrl}
            size="lg"
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="truncate text-[13px] font-semibold tracking-tight text-[var(--color-text)]">
              {displayName}
            </p>
            {handle ? (
              profile?.htmlUrl ? (
                <button
                  type="button"
                  className="mt-0.5 block max-w-full truncate text-start text-[11px] text-[var(--color-accent)] hover:underline"
                  onClick={() => void openExternal(profile.htmlUrl)}
                >
                  {handle}
                </button>
              ) : (
                <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
                  {handle}
                </p>
              )
            ) : (
              <p className="mt-0.5 text-[11px] text-[var(--color-text-subtle)]">
                {authLoading
                  ? t("settings.account.loading")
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

        {profile?.bio ? (
          <p className="relative mt-3 line-clamp-3 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            {profile.bio}
          </p>
        ) : null}

        <div className="relative mt-3 flex flex-wrap gap-1.5">
          {profile?.htmlUrl ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void openExternal(profile.htmlUrl)}
            >
              {t("settings.account.openGithub")}
            </Button>
          ) : null}
          {!signedIn ? (
            <Button
              size="sm"
              onClick={() => {
                document
                  .querySelector('[data-tour="tour-settings-github"]')
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {t("settings.account.connect")}
            </Button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
