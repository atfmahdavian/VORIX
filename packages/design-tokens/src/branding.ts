/**
 * Configurable product branding. Display name is intentionally undecided;
 * override these values without touching application logic.
 */
export const branding = {
  /** Internal package / monorepo identifier — do not change casually. */
  internalId: "gitmanager",
  /** Bundle / Tauri identifier. */
  appIdentifier: "app.gitmanager.desktop",
  /** User-facing product name (placeholder until brand is finalized). */
  displayName: "Forge",
  /** Short tagline shown on welcome / empty states. */
  tagline: "Local Git workspaces for serious repository work.",
  /** One-line product description. */
  description:
    "Manage local repositories with precise Git operations, professional diffs, and a quiet desktop workspace.",
} as const;

export type Branding = typeof branding;
