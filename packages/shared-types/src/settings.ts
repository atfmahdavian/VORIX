import { z } from "zod";

export const ThemePreferenceSchema = z.enum(["system", "light", "dark"]);
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>;

export const AppLocaleSchema = z.enum(["en", "fa", "fr", "ar", "zh", "ko", "de"]);
export type AppLocale = z.infer<typeof AppLocaleSchema>;

export const PullStrategySchema = z.enum(["ff-only", "merge", "rebase"]);
export type PullStrategy = z.infer<typeof PullStrategySchema>;

export const ApplicationSettingsSchema = z.object({
  theme: ThemePreferenceSchema,
  locale: AppLocaleSchema,
  gitExecutablePath: z.string().nullable(),
  defaultWorkspaceId: z.string().uuid().nullable(),
  onboardingCompleted: z.boolean(),
  sidebarCollapsed: z.boolean(),
  pullStrategy: PullStrategySchema.default("ff-only"),
  externalEditorPath: z.string().nullable().default(null),
  /** Optional in-app avatar (data URL). Shown when GitHub has no photo or as an override. */
  avatarDataUrl: z.string().nullable().default(null),
});

export type ApplicationSettings = z.infer<typeof ApplicationSettingsSchema>;

export const UpdateSettingsInputSchema = ApplicationSettingsSchema.partial();
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInputSchema>;

export const DEFAULT_SETTINGS: ApplicationSettings = {
  theme: "system",
  locale: "en",
  gitExecutablePath: null,
  defaultWorkspaceId: null,
  onboardingCompleted: false,
  sidebarCollapsed: false,
  pullStrategy: "ff-only",
  externalEditorPath: null,
  avatarDataUrl: null,
};
