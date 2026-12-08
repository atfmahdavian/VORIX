import { useTranslation } from "react-i18next";
import { branding } from "@gitmanager/design-tokens";
import { useGitQuery, useRepositoryStatusQuery, useSettingsQuery } from "@/hooks/queries";
import { isWorkingTreeClean } from "@/lib/repository-status";
import { resolveTheme } from "@/lib/theme";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

export function StatusBar() {
  const { t } = useTranslation();
  const gitQuery = useGitQuery();
  const settingsQuery = useSettingsQuery();
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);
  const statusQuery = useRepositoryStatusQuery(activeRepositoryId);
  const theme = settingsQuery.data ? resolveTheme(settingsQuery.data.theme) : "dark";
  const runtime = nativeApi.runtime();

  const branch =
    statusQuery.data?.branch.head ??
    (statusQuery.data?.branch.detached ? t("status.detached") : null);
  const clean = statusQuery.data ? isWorkingTreeClean(statusQuery.data) : null;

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
        <span>{theme}</span>
        <span aria-hidden>·</span>
        <span title="Designer">{t("status.designedBy", { name: branding.designer })}</span>
      </div>
    </footer>
  );
}
