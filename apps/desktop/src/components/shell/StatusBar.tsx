import { useTranslation } from "react-i18next";
import { useGitQuery, useRepositoryStatusQuery, useSettingsQuery } from "@/hooks/queries";
import { isWorkingTreeClean } from "@/lib/repository-status";
import { resolveTheme } from "@/lib/theme";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";
import { useUpdateStore } from "@/stores/update-store";

export function StatusBar() {
  const { t } = useTranslation();
  const gitQuery = useGitQuery();
  const settingsQuery = useSettingsQuery();
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const setView = useUiStore((s) => s.setView);
  const statusQuery = useRepositoryStatusQuery(activeRepositoryId);
  const theme = settingsQuery.data ? resolveTheme(settingsQuery.data.theme) : "dark";
  const runtime = nativeApi.runtime();
  const updatePhase = useUpdateStore((s) => s.phase);
  const currentVersion = useUpdateStore((s) => s.currentVersion);
  const remote = useUpdateStore((s) => s.remote);
  const check = useUpdateStore((s) => s.check);
  const installOrDownload = useUpdateStore((s) => s.installOrDownload);

  const branch =
    statusQuery.data?.branch.head ??
    (statusQuery.data?.branch.detached ? t("status.detached") : null);
  const clean = statusQuery.data ? isWorkingTreeClean(statusQuery.data) : null;
  const updateReady = updatePhase === "available";

  return (
    <footer className="flex h-[var(--statusbar-height)] shrink-0 items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-statusbar)] px-3 forge-mono text-[11px] text-[var(--color-text-subtle)]">
      <div className="flex min-w-0 items-center gap-2.5 truncate">
        <span>
          {runtime === "web"
            ? t("status.web")
            : runtime === "tauri"
              ? t("status.desktop")
              : t("status.preview")}
        </span>
        <span aria-hidden>·</span>
        <span>
          {gitQuery.isLoading
            ? t("status.gitLoading")
            : gitQuery.data?.installed
              ? (gitQuery.data.version ?? "Git")
              : t("status.gitNotFound")}
        </span>
        {activeRepositoryId && branch ? (
          <>
            <span aria-hidden>·</span>
            <span className="truncate">{branch}</span>
            {clean !== null ? (
              <>
                <span aria-hidden>·</span>
                <span
                  className={
                    clean ? "text-[var(--color-success)]" : "text-[var(--color-warning)]"
                  }
                >
                  {clean ? t("status.clean") : t("status.changes")}
                </span>
              </>
            ) : null}
          </>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        {updateReady ? (
          <button
            type="button"
            className="rounded-[var(--radius-sm)] bg-[var(--color-accent-muted)] px-1.5 py-0.5 font-medium text-[var(--color-accent)] hover:opacity-90"
            title={t("update.statusAvailable", { version: remote?.version ?? "" })}
            onClick={() => void installOrDownload()}
          >
            {t("update.statusCta", { version: remote?.version ?? "" })}
          </button>
        ) : (
          <button
            type="button"
            className="hover:text-[var(--color-text-muted)]"
            title={t("update.check")}
            onClick={() => {
              setView("settings");
              void check({ force: true });
            }}
          >
            v{currentVersion ?? "…"}
          </button>
        )}
        <span aria-hidden>·</span>
        <span>{theme}</span>
      </div>
    </footer>
  );
}
