import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button, cn } from "@gitmanager/ui";
import { useUpdateStore } from "@/stores/update-store";

/** Always-on auto-update strip — visible whenever a newer GitHub release exists. */
export function UpdateBanner() {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const currentVersion = useUpdateStore((s) => s.currentVersion);
  const remote = useUpdateStore((s) => s.remote);
  const nativeUpdate = useUpdateStore((s) => s.nativeUpdate);
  const progress = useUpdateStore((s) => s.progress);
  const error = useUpdateStore((s) => s.error);
  const check = useUpdateStore((s) => s.check);
  const installOrDownload = useUpdateStore((s) => s.installOrDownload);
  const dismiss = useUpdateStore((s) => s.dismiss);
  const openReleasePage = useUpdateStore((s) => s.openReleasePage);

  useEffect(() => {
    void check();
    const id = window.setInterval(() => void check(), 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [check]);

  const version = nativeUpdate?.version ?? remote?.version ?? null;
  const show =
    phase === "available" ||
    phase === "downloading" ||
    phase === "restarting" ||
    phase === "error";

  if (!show) return null;

  const canInstallNative = Boolean(nativeUpdate);
  const primaryLabel = canInstallNative
    ? t("update.action")
    : t("update.download");

  return (
    <div
      data-tour="tour-update-banner"
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-3 py-2.5 text-body-sm",
        phase === "error"
          ? "border-[color-mix(in_srgb,var(--color-danger)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)]"
          : "border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)]",
      )}
      role="status"
    >
      <div className="min-w-0">
        {phase === "available" && version ? (
          <div>
            <p className="font-semibold text-[var(--color-text)]">
              {t("update.availableTitle", { version })}
            </p>
            <p className="mt-0.5 text-caption text-[var(--color-text-muted)]">
              {canInstallNative
                ? t("update.availableNative", {
                    current: currentVersion ?? "—",
                  })
                : t("update.availableGithub", {
                    current: currentVersion ?? "—",
                  })}
            </p>
          </div>
        ) : null}
        {phase === "downloading" ? (
          <p className="font-medium text-[var(--color-text)]">
            {t("update.downloading", { version: version ?? "" })}
            {progress != null ? ` · ${progress}%` : ""}
          </p>
        ) : null}
        {phase === "restarting" ? (
          <p className="font-medium text-[var(--color-text)]">
            {t("update.restarting", { version: version ?? "" })}
          </p>
        ) : null}
        {phase === "error" ? (
          <p className="font-medium text-[var(--color-text)]">
            {error ?? t("update.failed")}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {phase === "available" ? (
          <>
            <Button size="sm" onClick={() => void installOrDownload()}>
              {primaryLabel}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void openReleasePage()}>
              {t("update.viewRelease")}
            </Button>
            <Button size="sm" variant="ghost" onClick={dismiss}>
              {t("common.later")}
            </Button>
          </>
        ) : null}
        {phase === "error" ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => void check({ force: true })}>
              {t("update.retry")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void openReleasePage()}>
              {t("update.viewRelease")}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
