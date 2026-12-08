/**
 * Design tokens for the Forge visual language:
 * graphite surfaces, mint-teal accent, high information density.
 */
export const colors = {
  light: {
    bg: "#F4F6F8",
    bgElevated: "#FFFFFF",
    bgSubtle: "#E8EDF2",
    bgMuted: "#DDE4EB",
    border: "#C5D0DB",
    borderStrong: "#9AABBC",
    text: "#0D1520",
    textMuted: "#4A5B6D",
    textSubtle: "#6B7C8F",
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
    focus: "#0D9488",
    sidebar: "#EBEEF2",
    statusbar: "#E2E8EF",
  },
  dark: {
    bg: "#0B0F14",
    bgElevated: "#121821",
    bgSubtle: "#1A2332",
    bgMuted: "#243044",
    border: "#2A384C",
    borderStrong: "#3D516A",
    text: "#E8EEF5",
    textMuted: "#9AADC2",
    textSubtle: "#6F849A",
    accent: "#2DD4BF",
    accentHover: "#5EEAD4",
    accentMuted: "#134E4A",
    accentContrast: "#042F2E",
    danger: "#F87171",
    dangerMuted: "#450A0A",
    warning: "#FBBF24",
    warningMuted: "#451A03",
    success: "#34D399",
    successMuted: "#064E3B",
    focus: "#2DD4BF",
    sidebar: "#0E141C",
    statusbar: "#0A0E13",
  },
} as const;

export const typography = {
  fontSans: '"Outfit", "Segoe UI", sans-serif',
  fontMono: '"JetBrains Mono", "SF Mono", ui-monospace, monospace',
  size: {
    xs: "0.75rem",
    sm: "0.8125rem",
    md: "0.875rem",
    base: "0.9375rem",
    lg: "1.0625rem",
    xl: "1.25rem",
    "2xl": "1.5rem",
    "3xl": "1.875rem",
    "4xl": "2.25rem",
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
    normal: "1.5",
    relaxed: "1.625",
  },
  tracking: {
    tight: "-0.02em",
    normal: "0",
    wide: "0.04em",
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
  sm: "0 1px 2px rgba(13, 21, 32, 0.06)",
  md: "0 4px 12px rgba(13, 21, 32, 0.08)",
  lg: "0 12px 32px rgba(13, 21, 32, 0.12)",
  focus: "0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-focus)",
} as const;

export const motion = {
  fast: "120ms",
  normal: "200ms",
  slow: "320ms",
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

export const layout = {
  sidebarWidth: "260px",
  sidebarCollapsedWidth: "56px",
  statusbarHeight: "28px",
  titlebarHeight: "40px",
  contentMaxWidth: "1200px",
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
