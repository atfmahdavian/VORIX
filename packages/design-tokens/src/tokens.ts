/**
 * VORIX design tokens: the single source for colour, type, space, radius,
 * shadow, motion and layout. `tokens.css` mirrors the colour, radius, motion
 * and layout values below; apps/desktop/src/lib/design-tokens.test.ts fails
 * when the two drift apart.
 *
 * Palette: graphite surfaces, crisp 1px edges, one electric accent and a
 * pink spark. Flat and modern — no glass glow.
 */
export const colors = {
  light: {
    bg: "#F5F6F8",
    bgElevated: "#FFFFFF",
    bgSubtle: "#EEF0F4",
    bgMuted: "#E2E5EB",
    border: "#E3E6EB",
    borderStrong: "#C3C9D4",
    text: "#14171C",
    textMuted: "#4B5360",
    textSubtle: "#68707D",
    accent: "#4F6EF7",
    accentHover: "#3B5AE0",
    accentMuted: "#E8EDFB",
    accentContrast: "#FFFFFF",
    neon: "#E0468B",
    neonHover: "#C93678",
    neonMuted: "#FBE9F1",
    neonContrast: "#FFFFFF",
    selection: "#E8EDFB",
    danger: "#C22A44",
    dangerMuted: "#FBEAED",
    onDanger: "#FFFFFF",
    warning: "#8A530B",
    warningMuted: "#FBF2E6",
    success: "#0F6B4C",
    successMuted: "#E6F4EE",
    info: "#4F6EF7",
    infoMuted: "#E8EDFB",
    focus: "#4F6EF7",
    sidebar: "#F1F3F6",
    statusbar: "#ECEEF2",
    diffAddBg: "#E6F4EE",
    diffDelBg: "#FBEAED",
    diffHunk: "#B4346E",
  },
  dark: {
    bg: "#0A0B0F",
    bgElevated: "#111318",
    bgSubtle: "#171A20",
    bgMuted: "#1F232B",
    border: "#262B34",
    borderStrong: "#3A4150",
    text: "#E8EAF0",
    textMuted: "#9AA1AE",
    textSubtle: "#6F7787",
    accent: "#6B8CFF",
    accentHover: "#8AA4FF",
    accentMuted: "#16203A",
    accentContrast: "#0A0E1A",
    neon: "#FF6AA8",
    neonHover: "#FF8CBB",
    neonMuted: "#3A1B2A",
    neonContrast: "#1A0A11",
    selection: "#1A2238",
    danger: "#F0838F",
    dangerMuted: "#3A2026",
    onDanger: "#1A0A0D",
    warning: "#E0B070",
    warningMuted: "#3A2D1A",
    success: "#6ECFAE",
    successMuted: "#153029",
    info: "#9FB6FF",
    infoMuted: "#18213B",
    focus: "#6B8CFF",
    sidebar: "#0B0D11",
    statusbar: "#08090D",
    diffAddBg: "#153029",
    diffDelBg: "#38212A",
    diffHunk: "#FF6AA8",
  },
} as const;

export const typography = {
  fontSans: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontMono: '"JetBrains Mono", "SF Mono", ui-monospace, monospace',
  /** Named scale. Each step is a Tailwind utility too (text-caption, text-body …). */
  scale: {
    micro: { size: "0.6875rem", lineHeight: "0.875rem", weight: "600", tracking: "0.04em" },
    caption: { size: "0.75rem", lineHeight: "1rem", weight: "500", tracking: "0" },
    bodySm: { size: "0.8125rem", lineHeight: "1.125rem", weight: "400", tracking: "0" },
    body: { size: "0.875rem", lineHeight: "1.25rem", weight: "400", tracking: "0" },
    titleSm: { size: "1rem", lineHeight: "1.375rem", weight: "600", tracking: "-0.01em" },
    title: { size: "1.25rem", lineHeight: "1.625rem", weight: "600", tracking: "-0.015em" },
    display: { size: "1.875rem", lineHeight: "2.125rem", weight: "700", tracking: "-0.02em" },
  },
} as const;

/** 4px grid. */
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
  xs: "0.25rem",
  sm: "0.375rem",
  md: "0.5rem",
  lg: "0.75rem",
  xl: "1rem",
  full: "999px",
} as const;

export const shadows = {
  sm: "0 1px 2px rgba(20, 32, 70, 0.06), 0 1px 1px rgba(20, 32, 70, 0.04)",
  md: "0 12px 32px rgba(20, 32, 70, 0.1)",
  lg: "0 24px 56px rgba(20, 32, 70, 0.16)",
  focus: "0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-focus)",
} as const;

export const motion = {
  fast: "120ms",
  normal: "180ms",
  slow: "260ms",
  theme: "220ms",
  ease: "cubic-bezier(0.2, 0, 0, 1)",
} as const;

export const layout = {
  sidebarWidth: "280px",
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
  sticky: 10,
  dropdown: 40,
  overlay: 60,
  modal: 70,
  toast: 80,
  commandPalette: 90,
} as const;
