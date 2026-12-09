import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { EVENTS } from "@gitmanager/git-contracts";
import type { GithubAuthStatus, GithubLoginProgressEvent } from "@gitmanager/shared-types";
import { Button, cn } from "@gitmanager/ui";
import { listen } from "@tauri-apps/api/event";
import { GithubPersonCard } from "@/components/repository/GitProfileCard";
import { useGithubProfileQuery } from "@/hooks/queries";
import { InvokeError, isTauriRuntime } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";

export function GithubAuthPanel({ className }: { className?: string }) {
  const { t } = useTranslation();
  const showFeedback = useFeedbackStore((s) => s.show);
  const [auth, setAuth] = useState<GithubAuthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<GithubLoginProgressEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await nativeApi.getGithubAuthStatus();
      setAuth(next);
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("settings.github.statusFailed");
      setError(details);
      setAuth({
        loggedIn: false,
        account: null,
        protocol: null,
        detail: details,
        cliInstalled: false,
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    let unlisten: (() => void) | undefined;
    void listen<GithubLoginProgressEvent>(EVENTS.githubLoginProgress, (event) => {
      if (!active) return;
      setProgress(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    setProgress({
      userCode: null,
      verificationUri: null,
      browserOpened: false,
      message: t("settings.github.starting"),
    });
    try {
      const next = await nativeApi.startGithubWebLogin();
      setAuth(next);
      setProgress(null);
      showFeedback(
        "success",
        next.account
          ? t("settings.github.signedInAs", { account: next.account })
          : t("settings.github.signedIn"),
      );
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("settings.github.loginFailed");
      setError(details);
      showFeedback("error", t("settings.github.loginFailed"), details);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await nativeApi.logoutGithub();
      setAuth(next);
      setProgress(null);
      showFeedback("success", t("settings.github.signedOut"));
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : err instanceof Error
            ? err.message
            : t("settings.github.logoutFailed");
      setError(details);
      showFeedback("error", t("settings.github.logoutFailed"), details);
    } finally {
      setBusy(false);
    }
  };

  const cliMissing = auth?.cliInstalled === false;
  const signedIn = Boolean(auth?.loggedIn);
  const viewerQuery = useGithubProfileQuery({
    login: auth?.account,
    enabled: signedIn && Boolean(auth?.account),
  });

  return (
    <div
      className={cn(
        "space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold text-[var(--color-text)]">
            {t("settings.github.cardTitle")}
          </p>
          <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            {t("settings.github.cardBody")}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
            loading
              ? "bg-[var(--color-bg-muted)] text-[var(--color-text-subtle)]"
              : signedIn
                ? "bg-[var(--color-success-muted)] text-[var(--color-success)]"
                : cliMissing
                  ? "bg-[var(--color-warning-muted)] text-[var(--color-warning)]"
                  : "bg-[var(--color-bg-muted)] text-[var(--color-text-muted)]",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              loading
                ? "bg-[var(--color-text-subtle)]"
                : signedIn
                  ? "gm-pulse-dot bg-[var(--color-success)]"
                  : "bg-current",
            )}
          />
          {loading
            ? t("settings.github.checking")
            : signedIn
              ? t("settings.github.connected")
              : cliMissing
                ? t("settings.github.cliMissing")
                : t("settings.github.notConnected")}
        </span>
      </div>

      {signedIn ? (
        <div className="space-y-2">
          <GithubPersonCard
            profile={viewerQuery.data}
            fallbackName={auth?.account}
            fallbackEmail={null}
          />
          <p className="px-0.5 text-[11px] text-[var(--color-text-subtle)]">
            {auth?.protocol
              ? t("settings.github.protocol", { protocol: auth.protocol })
              : t("settings.github.ready")}
          </p>
        </div>
      ) : null}

      {busy && progress ? (
        <div className="space-y-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]/60 px-3 py-3">
          <p className="text-[12px] text-[var(--color-text)]">{progress.message}</p>
          {progress.userCode ? (
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {t("settings.github.oneTimeCode")}{" "}
              <span className="forge-mono text-sm font-semibold tracking-wider text-[var(--color-text)]">
                {progress.userCode}
              </span>
            </p>
          ) : null}
          {progress.verificationUri ? (
            <p className="truncate forge-mono text-[10px] text-[var(--color-text-subtle)]">
              {progress.verificationUri}
            </p>
          ) : null}
        </div>
      ) : null}

      {cliMissing ? (
        <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
          {t("settings.github.installCli")}
        </p>
      ) : null}

      {error ? (
        <p className="text-[11px] text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {signedIn ? (
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void signOut()}>
            {t("settings.github.signOut")}
          </Button>
        ) : (
          <Button size="sm" loading={busy} disabled={cliMissing} onClick={() => void signIn()}>
            {t("settings.github.signInBrowser")}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || loading}
          onClick={() => void refresh()}
        >
          {t("settings.github.refresh")}
        </Button>
      </div>
    </div>
  );
}
