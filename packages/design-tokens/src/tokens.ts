/**
 * VORIX visual language: cool neutrals with electric blue
 * primary actions in clear blue; soft rose only as secondary accent.
 */
export const colors = {
  light: {
    bg: "#FBFBFE",
    bgElevated: "#FFFFFF",
    bgSubtle: "#F3F4FB",
    bgMuted: "#E8EAF6",
    border: "#E4E6F2",
    borderStrong: "#C4C8DE",
    text: "#0B1020",
    textMuted: "#4A5168",
    textSubtle: "#6B7290",
    accent: "#2F5BFF",
    accentHover: "#1F46E8",
    accentMuted: "#E8EEFF",
    accentContrast: "#FFFFFF",
    neon: "#FF2EA6",
    neonHover: "#E8198F",
    neonMuted: "#FFE6F4",
    neonContrast: "#FFFFFF",
    selection: "#EBEFFF",
    danger: "#D11F45",
    dangerMuted: "#FDECEF",
    warning: "#B85C0D",
    warningMuted: "#FFF4E8",
    success: "#0B7D5A",
    successMuted: "#E8F7F1",
    info: "#2F5BFF",
    infoMuted: "#E8EEFF",
    focus: "#2F5BFF",
    sidebar: "#F1F2FA",
    statusbar: "#ECEEF8",
    diffAddBg: "#E8F7F1",
    diffDelBg: "#FDECEF",
    diffHunk: "#FF2EA6",
  },
  dark: {
    bg: "#0C0E13",
    bgElevated: "#141820",
    bgSubtle: "#1A1F2A",
    bgMuted: "#242A38",
    border: "#2C3342",
    borderStrong: "#3F4758",
    text: "#EEF1F7",
    textMuted: "#A3ABC0",
    textSubtle: "#7A8399",
    accent: "#5B8CFF",
    accentHover: "#7AA0FF",
    accentMuted: "#18233A",
    accentContrast: "#FFFFFF",
    neon: "#E56BB0",
    neonHover: "#F084C0",
    neonMuted: "#2D1A28",
    neonContrast: "#140814",
    selection: "#1C2740",
    danger: "#F28B98",
    dangerMuted: "#3A2228",
    warning: "#E0B06A",
    warningMuted: "#3A2D1A",
    success: "#5ECF9F",
    successMuted: "#143028",
    info: "#7AA0FF",
    infoMuted: "#18233A",
    focus: "#5B8CFF",
    sidebar: "#0A0C11",
    statusbar: "#080A0E",
    diffAddBg: "#143028",
    diffDelBg: "#3A2228",
    diffHunk: "#E56BB0",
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
  sidebarCollapsedWidth: "60px",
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
