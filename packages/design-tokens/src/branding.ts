/**
 * Product branding. User-facing name: VORIX.
 * Internal package ids stay @gitmanager/* for stability.
 */
export const branding = {
  /** Internal package / monorepo identifier — do not change casually. */
  internalId: "gitmanager",
  /** Public GitHub repository name. */
  repositoryName: "VORIX",
  /** Full public repository URL. */
  repositoryUrl: "https://github.com/atfmahdavian/VORIX",
  /** Bundle / Tauri identifier. */
  appIdentifier: "app.gitmanager.desktop",
  /** User-facing product name. */
  displayName: "VORIX",
  /** Short tagline shown on welcome / empty states. */
  tagline: "Manage · Sync · Grow",
  /** One-line product description. */
  description:
    "A refined workspace for local repositories — precise operations, clear diffs, and an uncluttered desktop.",
  /** Designer / author credit (shown in Settings → About). */
  designer: "atfmahdavian",
  /** Brand image assets served from the desktop app public folder. */
  logos: {
    /** Official glossy branching emblem (used everywhere). */
    lockup: "/brand/vorix-logo.png",
    mark: "/brand/vorix-logo.png",
    arrow: "/brand/vorix-logo.png",
  },
} as const;

export type Branding = typeof branding;
