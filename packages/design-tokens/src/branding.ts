/**
 * Product branding. User-facing name and repository name: Helix.
 * Internal package ids stay @gitmanager/* for stability.
 */
export const branding = {
  /** Internal package / monorepo identifier — do not change casually. */
  internalId: "gitmanager",
  /** Public GitHub repository name. */
  repositoryName: "Helix",
  /** Bundle / Tauri identifier. */
  appIdentifier: "app.gitmanager.desktop",
  /** User-facing product name. */
  displayName: "Helix",
  /** Short tagline shown on welcome / empty states. */
  tagline: "The quiet shape of your Git history.",
  /** One-line product description. */
  description:
    "A refined workspace for local repositories — precise operations, clear diffs, and an uncluttered desktop.",
  /** Designer credit shown in the app footer. */
  designer: "atfmahdavian",
} as const;

export type Branding = typeof branding;
