import { useTranslation } from "react-i18next";
import { GitProfileAvatar } from "@/components/repository/GitProfileCard";
import { useGithubAccountQuery, useSettingsQuery } from "@/hooks/queries";
import { useUiStore } from "@/stores/ui-store";
import { ThemeToggle } from "./ThemeToggle";

export function TitleBar() {
  const { t } = useTranslation();
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const setProfileEditorOpen = useUiStore((s) => s.setProfileEditorOpen);
  const accountQuery = useGithubAccountQuery();
  const settingsQuery = useSettingsQuery();
  const account = accountQuery.data ?? null;
  const avatarUrl = settingsQuery.data?.avatarDataUrl ?? account?.avatarUrl ?? null;

  return (
    <header
      className="gm-glass-chrome flex h-9 shrink-0 items-center gap-2 border-b px-3"
      data-tauri-drag-region
    >
      <div className="min-w-0 flex-1" data-tauri-drag-region />
      <button
        type="button"
        aria-label={t("dash.searchCommand")}
        className="gm-glass-chip gm-press flex h-7 w-full max-w-sm items-center justify-between rounded-[var(--radius-md)] px-2.5 text-xs text-[var(--color-text-subtle)] hover:text-[var(--color-text)]"
        onClick={() => setCommandPaletteOpen(true)}
      >
        <span>{t("dash.searchCommand")}</span>
        <span className="forge-mono text-micro">⌘K</span>
      </button>
      <div className="min-w-0 flex-1" data-tauri-drag-region />
      <ThemeToggle />
      <button
        type="button"
        className="gm-press rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        title={t("profile.open")}
        aria-label={t("profile.open")}
        onClick={() => setProfileEditorOpen(true)}
      >
        <GitProfileAvatar
          name={account?.name || account?.login}
          login={account?.login}
          avatarUrl={avatarUrl}
          size="sm"
        />
      </button>
    </header>
  );
}
