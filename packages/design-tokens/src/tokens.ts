/**
 * Helix visual language: cool neutrals with electric blue
 * primary actions and neon pink accents.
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
    bg: "#0B0D14",
    bgElevated: "#12151F",
    bgSubtle: "#171B28",
    bgMuted: "#222738",
    border: "#2A3144",
    borderStrong: "#3D4660",
    text: "#F4F6FB",
    textMuted: "#A7AEC4",
    textSubtle: "#757E98",
    accent: "#4C82FF",
    accentHover: "#6B97FF",
    accentMuted: "#15203D",
    accentContrast: "#FFFFFF",
    neon: "#FF4FD8",
    neonHover: "#FF79E3",
    neonMuted: "#3A1833",
    neonContrast: "#140814",
    selection: "#1A2442",
    danger: "#FF8B9A",
    dangerMuted: "#3A2228",
    warning: "#F0B45A",
    warningMuted: "#3A2D1A",
    success: "#5DCEA0",
    successMuted: "#143028",
    info: "#8EB4FF",
    infoMuted: "#15203D",
    focus: "#4C82FF",
    sidebar: "#090B12",
    statusbar: "#070910",
    diffAddBg: "#143028",
    diffDelBg: "#3A2228",
    diffHunk: "#FF4FD8",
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
