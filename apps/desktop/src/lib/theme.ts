import type { ThemePreference } from "@gitmanager/shared-types";

export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "vorix.theme";
const THEME_TRANSITION_MS = 260;
const THEME_EVENT = "vorix:theme-applied";

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  if (typeof window === "undefined" || !window.matchMedia) {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Sets the theme on <html>. A change crossfades colours for a moment (unless
 * the user asks for reduced motion), and the result is remembered so the next
 * launch paints the right theme before the settings have loaded.
 */
export function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;

  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (root.dataset.theme && !reduceMotion) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), THEME_TRANSITION_MS);
  }

  root.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable; the theme still applies for this session.
  }
  window.dispatchEvent(new CustomEvent<ResolvedTheme>(THEME_EVENT, { detail: theme }));
}

/** The theme actually painted, which is what labels must show. */
export function readAppliedTheme(): ResolvedTheme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/** Notifies listeners whenever the painted theme changes. */
export function subscribeToAppliedTheme(
  listener: (theme: ResolvedTheme) => void,
): () => void {
  const handler = (event: Event) => {
    listener((event as CustomEvent<ResolvedTheme>).detail);
  };
  window.addEventListener(THEME_EVENT, handler);
  return () => window.removeEventListener(THEME_EVENT, handler);
}

/** Applies the last theme used, or the system one, before the first render. */
export function applyStoredTheme(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  const theme = stored === "light" || stored === "dark" ? stored : resolveTheme("system");
  document.documentElement.dataset.theme = theme;
}
