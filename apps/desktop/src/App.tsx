import { useEffect, useRef } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { AppLocale } from "@gitmanager/shared-types";
import { AppShell } from "@/components/shell/AppShell";
import { useSettingsQuery } from "@/hooks/queries";
import { applyDocumentLocale, isAppLocale } from "@/i18n";
import { applyTheme, resolveTheme } from "@/lib/theme";
import { DashboardScreen } from "@/screens/DashboardScreen";
import { DesignSystemScreen } from "@/screens/DesignSystemScreen";
import { RepositoryWorkspaceScreen } from "@/screens/RepositoryWorkspaceScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { WelcomeScreen } from "@/screens/WelcomeScreen";
import { useUiStore } from "@/stores/ui-store";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ThemeSync() {
  const settingsQuery = useSettingsQuery();

  useEffect(() => {
    const preference = settingsQuery.data?.theme ?? "system";
    applyTheme(resolveTheme(preference));

    if (preference !== "system" || typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(resolveTheme("system"));
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [settingsQuery.data?.theme]);

  return null;
}

function LocaleSync() {
  const settingsQuery = useSettingsQuery();
  const { i18n } = useTranslation();

  useEffect(() => {
    const locale: AppLocale = isAppLocale(settingsQuery.data?.locale)
      ? settingsQuery.data.locale
      : "en";
    if (i18n.language !== locale) {
      void i18n.changeLanguage(locale);
    }
    applyDocumentLocale(locale);
  }, [settingsQuery.data?.locale, i18n]);

  return null;
}

function BootRouter() {
  const settingsQuery = useSettingsQuery();
  const currentView = useUiStore((s) => s.currentView);
  const setView = useUiStore((s) => s.setView);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const bootstrapped = useRef(false);

  useEffect(() => {
    if (!settingsQuery.data || bootstrapped.current) return;
    bootstrapped.current = true;
    if (settingsQuery.data.defaultWorkspaceId) {
      setActiveWorkspaceId(settingsQuery.data.defaultWorkspaceId);
    }
    if (!settingsQuery.data.onboardingCompleted) {
      if (currentView === "welcome" || currentView === "dashboard") {
        setView("welcome");
      }
    } else if (currentView === "welcome") {
      setView("dashboard");
    }
    // Intentionally run once when settings first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsQuery.data]);

  if (currentView === "settings") return <SettingsScreen />;
  if (currentView === "design") return <DesignSystemScreen />;
  if (currentView === "repository") return <RepositoryWorkspaceScreen />;
  if (currentView === "dashboard") return <DashboardScreen />;
  return <WelcomeScreen />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <LocaleSync />
      <AppShell>
        <BootRouter />
      </AppShell>
    </QueryClientProvider>
  );
}
