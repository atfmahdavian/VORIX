import { useTranslation } from "react-i18next";
import type { ThemePreference } from "@gitmanager/shared-types";
import { cn } from "@gitmanager/ui";
import { useSettingsQuery, useUpdateSettingsMutation } from "@/hooks/queries";
import { useAppliedTheme } from "@/hooks/use-applied-theme";
import { applyTheme, resolveTheme } from "@/lib/theme";

const ORDER: ThemePreference[] = ["system", "light", "dark"];

function ThemeGlyph({ theme }: { theme: ThemePreference }) {
  if (theme === "light") {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden fill="none">
        <circle cx="8" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.3" />
        <path
          d="M8 1.6v1.4M8 13v1.4M1.6 8H3M13 8h1.4M3.5 3.5l1 1M11.5 11.5l1 1M12.5 3.5l-1 1M4.5 11.5l-1 1"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (theme === "dark") {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden fill="none">
        <path
          d="M13 9.6A5.6 5.6 0 1 1 6.4 3a4.6 4.6 0 0 0 6.6 6.6Z"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden fill="none">
      <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M8 2.6a5.4 5.4 0 0 1 0 10.8Z" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

/**
 * Theme switch that lives in the title bar, so the user can change the theme
 * from any screen — not only from Settings. One click advances Auto → Light → Dark.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation();
  const settingsQuery = useSettingsQuery();
  const updateSettings = useUpdateSettingsMutation();
  const preference: ThemePreference = settingsQuery.data?.theme ?? "system";
  const applied = useAppliedTheme();
  const label = t(`theme.${applied}`);
  const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length];

  const change = async (value: ThemePreference) => {
    applyTheme(resolveTheme(value));
    try {
      await updateSettings.mutateAsync({ theme: value });
    } catch {
      // Keep the visual change even if the database write fails.
    }
  };

  return (
    <button
      type="button"
      className={cn(
        "gm-glass-chip gm-press inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-micro text-[var(--color-text-subtle)] hover:text-[var(--color-text)]",
        className,
      )}
      title={t("theme.cycle", {
        mode: preference === "system" ? t("theme.system") : label,
      })}
      aria-label={t("theme.cycle", { mode: label })}
      onClick={() => void change(next)}
    >
      <ThemeGlyph theme={applied} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
