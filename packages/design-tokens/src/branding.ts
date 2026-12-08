/**
 * Product branding. User-facing name: VORIX.
 * Internal package ids stay @gitmanager/* for stability.
 */
export const branding = {
  /** Internal package / monorepo identifier — do not change casually. */
  internalId: "gitmanager",
  /** Public GitHub repository name. */
  repositoryName: "VORIX",
  /** Bundle / Tauri identifier. */
  appIdentifier: "app.gitmanager.desktop",
  /** User-facing product name. */
  displayName: "VORIX",
  /** Short tagline shown on welcome / empty states. */
  tagline: "Manage · Sync · Grow",
  /** One-line product description. */
  description:
    "A refined workspace for local repositories — precise operations, clear diffs, and an uncluttered desktop.",
  /** Designer credit shown in the app footer. */
  designer: "atfmahdavian",
  /** Brand image assets served from the desktop app public folder. */
  logos: {
    /** Full lockup with branching mark + wordmark + tagline */
    lockup: "/brand/vorix-lockup.jpg",
    /** Mark + wordmark on dark field */
    mark: "/brand/vorix-mark.jpg",
    /** Arrow / branch ribbon mark variant */
    arrow: "/brand/vorix-arrow.jpg",
  },
} as const;

export type Branding = typeof branding;
