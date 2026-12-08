import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Update } from "@tauri-apps/plugin-updater";
import { Button, cn } from "@gitmanager/ui";
import { isTauriRuntime } from "@/lib/invoke";

type BannerState =
  | { kind: "idle" }
  | { kind: "available"; update: Update }
  | { kind: "downloading"; version: string; progress: number | null }
  | { kind: "restarting"; version: string }
  | { kind: "error"; message: string };

export function UpdateBanner() {
  const { t } = useTranslation();
  const [state, setState] = useState<BannerState>({ kind: "idle" });
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  const checkForUpdate = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (!update) {
        setState({ kind: "idle" });
        return;
      }
      if (dismissedVersion && dismissedVersion === update.version) {
        await update.close();
        return;
      }
      setState({ kind: "available", update });
    } catch {
      // Offline / endpoint missing — stay quiet until the next check.
    }
  }, [dismissedVersion]);

  useEffect(() => {
    void checkForUpdate();
    const id = window.setInterval(() => void checkForUpdate(), 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [checkForUpdate]);

  const install = async () => {
    if (state.kind !== "available") return;
    const { update } = state;
    const version = update.version;
    setState({ kind: "downloading", version, progress: null });
    try {
      let received = 0;
      let total: number | null = null;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          total = event.data.contentLength ?? null;
          received = 0;
          setState({ kind: "downloading", version, progress: total ? 0 : null });
        } else if (event.event === "Progress") {
          received += event.data.chunkLength;
          const progress =
            total && total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null;
          setState({ kind: "downloading", version, progress });
        } else if (event.event === "Finished") {
          setState({ kind: "downloading", version, progress: 100 });
        }
      });
      setState({ kind: "restarting", version });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : t("update.failed"),
      });
    }
  };

  if (state.kind === "idle") return null;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2 text-[12px]",
        state.kind === "error"
          ? "border-[var(--color-danger)]/30 bg-[color-mix(in_oklab,var(--color-danger)_12%,transparent)] text-[var(--color-text)]"
          : "border-[var(--color-accent)]/25 bg-[color-mix(in_oklab,var(--color-accent)_12%,transparent)] text-[var(--color-text)]",
      )}
      role="status"
    >
      <div className="min-w-0">
        {state.kind === "available" ? (
          <p>{t("update.available", { version: state.update.version })}</p>
        ) : null}
        {state.kind === "downloading" ? (
          <p>
            {t("update.downloading", { version: state.version })}
            {state.progress != null ? ` · ${state.progress}%` : ""}
          </p>
        ) : null}
        {state.kind === "restarting" ? (
          <p>{t("update.restarting", { version: state.version })}</p>
        ) : null}
        {state.kind === "error" ? <p>{state.message}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {state.kind === "available" ? (
          <>
            <Button size="sm" onClick={() => void install()}>
              {t("update.action")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDismissedVersion(state.update.version);
                void state.update.close();
                setState({ kind: "idle" });
              }}
            >
              {t("common.later")}
            </Button>
          </>
        ) : null}
        {state.kind === "error" ? (
          <Button size="sm" variant="secondary" onClick={() => void checkForUpdate()}>
            {t("update.retry")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
