/**
 * Product branding. User-facing name is GitManager.
 * Internal package ids stay gitmanager.
 */
export const branding = {
  /** Internal package / monorepo identifier — do not change casually. */
  internalId: "gitmanager",
  /** Bundle / Tauri identifier. */
  appIdentifier: "app.gitmanager.desktop",
  /** User-facing product name. */
  displayName: "GitManager",
  /** Short tagline shown on welcome / empty states. */
  tagline: "Local Git workspaces for serious repository work.",
  /** One-line product description. */
  description:
    "Manage local repositories with precise Git operations, professional diffs, and a quiet desktop workspace.",
} as const;

export type Branding = typeof branding;
