/**
 * GitManager visual language: cool neutral surfaces,
 * clear blue reserved for focus and primary actions.
 */
export const colors = {
  light: {
    bg: "#FFFFFF",
    bgElevated: "#FFFFFF",
    bgSubtle: "#F3F5F9",
    bgMuted: "#E8ECF3",
    border: "#E7EBF2",
    borderStrong: "#C5CCD8",
    text: "#0C0F14",
    textMuted: "#4A5565",
    textSubtle: "#6B778A",
    accent: "#2F5BFF",
    accentHover: "#2148E8",
    accentMuted: "#EEF2FF",
    accentContrast: "#FFFFFF",
    selection: "#E8EEFF",
    danger: "#D11F45",
    dangerMuted: "#FDECEF",
    warning: "#B85C0D",
    warningMuted: "#FFF4E8",
    success: "#0B7D5A",
    successMuted: "#E8F7F1",
    info: "#2F5BFF",
    infoMuted: "#EEF2FF",
    focus: "#2F5BFF",
    sidebar: "#F3F5F9",
    statusbar: "#F0F2F6",
    diffAddBg: "#E8F7F1",
    diffDelBg: "#FDECEF",
    diffHunk: "#2F5BFF",
  },
  dark: {
    bg: "#101114",
    bgElevated: "#181B22",
    bgSubtle: "#1C2028",
    bgMuted: "#262B35",
    border: "#2A303B",
    borderStrong: "#3D4452",
    text: "#F4F6F8",
    textMuted: "#A7AEB8",
    textSubtle: "#727A86",
    accent: "#4C82FF",
    accentHover: "#6B97FF",
    accentMuted: "#18243D",
    accentContrast: "#FFFFFF",
    selection: "#1A2742",
    danger: "#FF8B9A",
    dangerMuted: "#3A2228",
    warning: "#F0B45A",
    warningMuted: "#3A2D1A",
    success: "#5DCEA0",
    successMuted: "#143028",
    info: "#8EB4FF",
    infoMuted: "#18243D",
    focus: "#4C82FF",
    sidebar: "#0C0E12",
    statusbar: "#0A0C10",
    diffAddBg: "#143028",
    diffDelBg: "#3A2228",
    diffHunk: "#8EB4FF",
  },
} as const;

export const typography = {
  fontSans: '"IBM Plex Sans", "Segoe UI", sans-serif',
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
  md: "0.5rem",
  lg: "0.625rem",
  xl: "0.75rem",
} as const;

export const shadows = {
  sm: "0 1px 2px rgba(12, 15, 20, 0.04)",
  md: "0 18px 44px rgba(12, 15, 20, 0.1)",
  lg: "0 24px 48px rgba(12, 15, 20, 0.12)",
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
