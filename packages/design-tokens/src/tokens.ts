/**
 * Design tokens for the Forge visual language:
 * quiet graphite surfaces, mint-teal accent, high information density.
 */
export const colors = {
  light: {
    bg: "#F7F8FA",
    bgElevated: "#FFFFFF",
    bgSubtle: "#EEF1F4",
    bgMuted: "#E4E9EF",
    border: "#D8DEE6",
    borderStrong: "#B4BEC9",
    text: "#111827",
    textMuted: "#4B5563",
    textSubtle: "#6B7280",
    accent: "#0F766E",
    accentHover: "#0D9488",
    accentMuted: "#CCFBF1",
    accentContrast: "#FFFFFF",
    danger: "#B91C1C",
    dangerMuted: "#FEE2E2",
    warning: "#B45309",
    warningMuted: "#FEF3C7",
    success: "#047857",
    successMuted: "#D1FAE5",
    info: "#0369A1",
    infoMuted: "#E0F2FE",
    focus: "#0D9488",
    sidebar: "#F1F3F6",
    statusbar: "#ECEFF3",
    diffAddBg: "#ECFDF5",
    diffDelBg: "#FEF2F2",
    diffHunk: "#0F766E",
  },
  dark: {
    bg: "#0C1017",
    bgElevated: "#131A24",
    bgSubtle: "#1A2330",
    bgMuted: "#243042",
    border: "#273244",
    borderStrong: "#3A4D66",
    text: "#E8EEF5",
    textMuted: "#9AA9BC",
    textSubtle: "#6F8094",
    accent: "#2DD4BF",
    accentHover: "#5EEAD4",
    accentMuted: "#134E4A",
    accentContrast: "#042F2E",
    danger: "#F87171",
    dangerMuted: "#3F1212",
    warning: "#FBBF24",
    warningMuted: "#3B2208",
    success: "#34D399",
    successMuted: "#0A3D2E",
    info: "#38BDF8",
    infoMuted: "#0C2A3D",
    focus: "#2DD4BF",
    sidebar: "#0E141C",
    statusbar: "#0A0E13",
    diffAddBg: "#0F2A22",
    diffDelBg: "#2A1416",
    diffHunk: "#5EEAD4",
  },
} as const;

export const typography = {
  fontSans: '"Outfit", "Segoe UI", sans-serif',
  fontMono: '"JetBrains Mono", "SF Mono", ui-monospace, monospace',
  size: {
    xs: "0.75rem",
    sm: "0.8125rem",
    md: "0.875rem",
    base: "0.875rem",
    lg: "1rem",
    xl: "1.125rem",
    "2xl": "1.25rem",
    "3xl": "1.5rem",
  },
  weight: {
    regular: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },
  lineHeight: {
    tight: "1.25",
    snug: "1.375",
    normal: "1.45",
    relaxed: "1.6",
  },
  tracking: {
    tight: "-0.01em",
    normal: "0",
    wide: "0.02em",
  },
} as const;

export const space = {
  0: "0",
  px: "1px",
  0.5: "0.125rem",
  1: "0.25rem",
  1.5: "0.375rem",
  2: "0.5rem",
  2.5: "0.625rem",
  3: "0.75rem",
  4: "1rem",
  5: "1.25rem",
  6: "1.5rem",
  8: "2rem",
  10: "2.5rem",
  12: "3rem",
  16: "4rem",
} as const;

export const radii = {
  none: "0",
  sm: "0.25rem",
  md: "0.375rem",
  lg: "0.5rem",
  xl: "0.75rem",
} as const;

export const shadows = {
  sm: "none",
  md: "0 8px 24px rgba(17, 24, 39, 0.08)",
  lg: "0 12px 32px rgba(17, 24, 39, 0.12)",
  focus: "0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-focus)",
} as const;

export const motion = {
  fast: "100ms",
  normal: "160ms",
  slow: "240ms",
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

export const layout = {
  sidebarWidth: "248px",
  sidebarCollapsedWidth: "52px",
  statusbarHeight: "26px",
  titlebarHeight: "36px",
  contextbarHeight: "40px",
  changesPaneWidth: "280px",
  commitPaneWidth: "300px",
  contentMaxWidth: "none",
} as const;

export const zIndex = {
  base: 0,
  dropdown: 40,
  sticky: 50,
  overlay: 60,
  modal: 70,
  toast: 80,
  commandPalette: 90,
} as const;
